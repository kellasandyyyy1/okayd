-- Push notifications, emails to clients, and fixes from the notification audit.

-- Tables ---------------------------------------------------------------------------

create type public.message_kind as enum (
  'brief_ready', 'preview_ready', 'addon_fee', 'payment_not_received', 'payment_confirmed'
);

-- Kinds of notification this editor turned off.
alter table public.profiles
  add column muted public.notification_kind[] not null default '{}' check (cardinality(muted) <= 8);
-- Taken by the function that sends to devices.
alter table public.notifications add column pushed boolean not null default false;

-- Browsers where an editor turned on notifications. Added through add_push_device.
create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  -- Messages are sent to this address, so only the known push services are allowed.
  endpoint text not null unique check (char_length(endpoint) <= 1000 and endpoint ~
    '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)+(push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com))/'),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  created_at timestamptz not null default now()
);
create index push_devices_owner_idx on public.push_devices (owner_id, created_at);

-- Every email an editor sent a client, or tried to.
create table public.client_emails (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  kind public.message_kind not null,
  state text not null default 'sending' check (state in ('sending', 'sent', 'failed')),
  error text check (char_length(error) <= 60), -- a mail server code, never an address
  created_at timestamptz not null default now()
);
create index client_emails_project_idx on public.client_emails (project_id, created_at desc);

-- The one key pair that signs push messages. The private half is in Vault.
create table private.push_key (
  only_one boolean primary key default true check (only_one),
  public_key text not null,
  secret_id uuid not null
);

-- Who can see them. Start from nothing, as for the other tables.
revoke all on public.push_devices, public.client_emails from anon, authenticated, service_role;
grant select, delete on public.push_devices to authenticated;
grant select on public.client_emails to authenticated;
grant update (muted) on public.profiles to authenticated;

alter table public.push_devices enable row level security;
alter table public.client_emails enable row level security;
alter table private.push_key enable row level security;

create policy "own devices: read" on public.push_devices for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "own devices: turn off" on public.push_devices for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "own emails: read" on public.client_emails for select to authenticated
  using (project_id in (select id from public.projects where owner_id = (select auth.uid())));

-- What clients do --------------------------------------------------------------------

create or replace function public.client_comment(
  p_project uuid, p_version uuid, p_body text, p_time_ms integer, p_pin_x real, p_pin_y real
) returns uuid
language plpgsql set search_path = '' as $$
declare
  current_status public.project_status;
  new_id uuid;
begin
  select status into current_status from public.projects where id = p_project for update;
  if not coalesce((p_version is null and current_status = 'brief_sent')
    or (p_version is not null and current_status = 'in_review'), false) then
    raise exception 'comments_are_closed';
  end if;
  -- A double tap, or a retry after the answer got lost. The lock above makes them take turns.
  select c.id into new_id from public.comments c
  where c.project_id = p_project and c.author = 'client' and c.body = p_body and c.resolved_at is null
    and c.created_at > now() - interval '1 minute'
    and (c.version_id, c.time_ms, c.pin_x, c.pin_y) is not distinct from (p_version, p_time_ms, p_pin_x, p_pin_y);
  if new_id is not null then
    return new_id;
  end if;
  insert into public.comments (project_id, version_id, author, body, time_ms, pin_x, pin_y)
  values (p_project, p_version, 'client', p_body, p_time_ms, p_pin_x, p_pin_y)
  returning id into new_id;
  return new_id;
end $$;

-- Uses one round. With none left, the editor has to set a fee first. p_note is
-- optional when the client already left comments on this version.
create or replace function public.client_request_changes(p_project uuid, p_version uuid, p_note text) returns void
language plpgsql set search_path = '' as $$
declare
  current_status public.project_status;
  latest uuid;
  has_round boolean;
begin
  select status into current_status from public.projects where id = p_project for update;
  if current_status is distinct from 'in_review' then
    raise exception 'comments_are_closed';
  end if;
  select id into latest from public.versions
  where project_id = p_project order by number desc limit 1;
  if latest is distinct from p_version then
    raise exception 'newer_version_available';
  end if;
  if exists (
    select 1 from public.change_requests
    where project_id = p_project and state in ('needs_fee', 'fee_offered', 'accepted')
  ) then
    raise exception 'changes_in_progress';
  end if;

  if p_note is null and not exists (
    select 1 from public.comments
    where version_id = p_version and author = 'client' and resolved_at is null
  ) then
    raise exception 'say_what_to_change';
  end if;

  select b.revisions_included > (
    select count(*) from public.change_requests c where c.project_id = p_project and c.included)
  into has_round from public.briefs b where b.project_id = p_project;
  insert into public.change_requests (project_id, version_id, included, state)
  values (p_project, p_version, has_round,
    case when has_round then 'accepted' else 'needs_fee' end::public.change_state);
  -- After the request, so notify_editor knows the note is part of it.
  if p_note is not null then
    insert into public.comments (project_id, version_id, author, body)
    values (p_project, p_version, 'client', p_note);
  end if;
end $$;

create or replace function private.notify_editor() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  project uuid;
  what public.notification_kind;
begin
  if tg_table_name = 'projects' then
    project := new.id;
    what := case
      when new.status = 'brief_approved' then 'brief_approved'
      when new.status = 'approved' and old.status = 'in_review' then 'version_approved'
      when new.status = 'payment_sent' then 'payment_sent'
    end;
  elsif tg_table_name = 'comments' then
    project := new.project_id;
    what := case when new.author = 'client' then 'comment' end;
  elsif tg_op = 'INSERT' then
    project := new.project_id;
    what := case new.state when 'needs_fee' then 'extra_round_requested' else 'changes_requested' end;
  elsif old.state = 'fee_offered' then
    project := new.project_id;
    what := case new.state when 'accepted' then 'fee_accepted' when 'declined' then 'fee_declined' end;
  end if;
  if what is null or exists (
    select 1 from public.projects p join public.profiles e on e.id = p.owner_id
    where p.id = project and what = any (e.muted)
  ) then
    return null;
  end if;
  -- One click can do several things but is one notification. A note that comes with
  -- a request adds nothing, and approving replaces the fee it turned down.
  if what = 'comment' and exists (
    select 1 from public.notifications n where n.project_id = project and n.kind <> 'comment' and n.created_at = now()
  ) then
    return null;
  end if;
  delete from public.notifications n where n.project_id = project and n.kind <> 'comment' and n.created_at = now();
  insert into public.notifications as n (owner_id, project_id, kind)
  select p.owner_id, p.id, what from public.projects p where p.id = project
  on conflict (project_id) where kind = 'comment' and read_at is null
  do update set times = n.times + 1, created_at = now();
  return null;
end $$;

-- Push notifications -------------------------------------------------------------
-- security definer: these reach Vault, or a row that belongs to someone else.

-- A browser has one address, whoever is signed in. The last to turn it on gets it.
create function private.add_push_device(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  insert into public.push_devices (owner_id, endpoint, p256dh, auth)
  values (me, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set owner_id = me, p256dh = p_p256dh, auth = p_auth, created_at = now();
  delete from public.push_devices where id in (
    select id from public.push_devices where owner_id = me order by created_at desc offset 10);
end $$;

-- What was just recorded for this project, once, with everything needed to send it.
-- Null when there's nothing, that kind is off, or no device is on.
create function private.take_push(p_project uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  taken public.notifications;
begin
  update public.notifications set pushed = true where id = (
    select id from public.notifications
    where project_id = p_project and kind <> 'comment' and not pushed and read_at is null
      and created_at > now() - interval '1 minute'
    order by created_at desc limit 1 for update skip locked)
  returning * into taken;
  if taken.id is null then
    return null;
  end if;
  return (
    select jsonb_build_object('project_id', p.id, 'kind', taken.kind, 'title', p.title, 'client_name', p.client_name,
      'keys', jsonb_build_object('public_key', k.public_key, 'private_key', s.decrypted_secret),
      'devices', d.list)
    from public.projects p
    cross join private.push_key k
    join vault.decrypted_secrets s on s.id = k.secret_id
    cross join lateral (
      select jsonb_agg(jsonb_build_object('endpoint', v.endpoint, 'p256dh', v.p256dh, 'auth', v.auth)) as list
      from public.push_devices v where v.owner_id = p.owner_id) d
    where p.id = p_project and d.list is not null);
end $$;

create function private.get_push_key() returns text
language sql stable security definer set search_path = '' as $$ select public_key from private.push_key $$;

create function private.create_push_key(p_public text, p_private text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('okayd push key'));
  if not exists (select 1 from private.push_key) then
    insert into private.push_key (public_key, secret_id) values (p_public, vault.create_secret(p_private));
  end if;
  return private.get_push_key();
end $$;

create function private.forget_push_device(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_devices where endpoint = p_endpoint
$$;

create function public.add_push_device(p_endpoint text, p_p256dh text, p_auth text) returns void
language sql set search_path = '' as $$ select private.add_push_device(p_endpoint, p_p256dh, p_auth) $$;
create function public.take_push(p_project uuid) returns jsonb
language sql set search_path = '' as $$ select private.take_push(p_project) $$;
create function public.get_push_key() returns text
language sql stable set search_path = '' as $$ select private.get_push_key() $$;
create function public.create_push_key(p_public text, p_private text) returns text
language sql set search_path = '' as $$ select private.create_push_key(p_public, p_private) $$;
create function public.forget_push_device(p_endpoint text) returns void
language sql set search_path = '' as $$ select private.forget_push_device(p_endpoint) $$;

-- Emails to clients -----------------------------------------------------------------
-- security definer: reads the editor's address, the token and the limits, and writes
-- the log. Runs as the editor, so it checks that the project is theirs.

-- Everything the "send-email" function needs for one email, or { error }. Errors are
-- returned instead of raised, because an exception would roll back the count.
create function private.begin_client_email(p_project uuid, p_kind public.message_kind) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  project public.projects;
  change public.change_state;
  current_kind public.message_kind;
  token text;
  email_id uuid;
begin
  -- The lock makes a double tap take turns.
  select * into project from public.projects where id = p_project and owner_id = me for update;
  if project.id is null then
    return '{"error": "project_not_found"}';
  end if;

  -- The same choice as kindFor in src/lib/messages.ts.
  select c.state into change from public.change_requests c
  where c.project_id = p_project and c.state in ('needs_fee', 'fee_offered', 'accepted');
  current_kind := case
    when project.status = 'brief_sent' then 'brief_ready'
    when project.status = 'in_review' and change = 'fee_offered' then 'addon_fee'
    when project.status = 'in_review' and change is null then 'preview_ready'
    when project.status = 'approved' and exists (
      select 1 from public.payments y where y.project_id = p_project) then 'payment_not_received'
    when project.status = 'paid' then 'payment_confirmed'
  end;
  if current_kind is distinct from p_kind then
    return '{"error": "message_outdated"}';
  end if;
  if project.client_email is null then
    return '{"error": "email_missing"}';
  end if;
  token := private.get_client_link(p_project);
  if token is null then
    return '{"error": "link_missing"}';
  end if;

  -- One at a time. After a minute the try counts as lost, since sending stops well before.
  if exists (
    select 1 from public.client_emails m where m.project_id = p_project and m.kind = p_kind
      and m.state = 'sending' and m.created_at > now() - interval '1 minute'
  ) then
    return '{"error": "email_sending"}';
  end if;

  -- The last one keeps the shared account under Gmail's own limit of 500 a day.
  if not private.within_limit('email:' || p_project || ':' || p_kind, 3, interval '1 hour')
    or not private.within_limit('email:' || me, 30, interval '1 day')
    or not private.within_limit('email:all', 400, interval '1 day') then
    return '{"error": "email_limit"}';
  end if;

  insert into public.client_emails (project_id, kind) values (p_project, p_kind) returning id into email_id;
  return (
    select jsonb_build_object('id', email_id, 'to', project.client_email, 'reply_to', u.email,
      'editor_name', e.display_name, 'client_name', project.client_name, 'title', project.title, 'token', token,
      'version', (select coalesce(max(v.number), 1) from public.versions v where v.project_id = p_project),
      'final_ready', exists (
        select 1 from public.versions v where v.id = project.approved_version_id and v.final_path is not null))
    from public.profiles e join auth.users u on u.id = e.id where e.id = me);
end $$;

create function private.finish_client_email(p_id uuid, p_error text) returns void
language sql security definer set search_path = '' as $$
  update public.client_emails
  set state = case when p_error is null then 'sent' else 'failed' end, error = left(p_error, 60)
  where id = p_id and state = 'sending'
$$;

create function public.begin_client_email(p_project uuid, p_kind public.message_kind) returns jsonb
language sql set search_path = '' as $$ select private.begin_client_email(p_project, p_kind) $$;
create function public.finish_client_email(p_id uuid, p_error text) returns void
language sql set search_path = '' as $$ select private.finish_client_email(p_id, p_error) $$;

-- Live updates ---------------------------------------------------------------------

-- Read on one device, so the badge clears on the others. Never told to the client.
create function private.announce_read() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send('{}'::jsonb, 'changed', 'editor:' || r.owner_id, true)
  from (select distinct owner_id from changed) r;
  return null;
end $$;

create trigger announce_read after update on public.notifications
  referencing new table as changed for each statement execute function private.announce_read();

-- Who can call them ----------------------------------------------------------------

revoke execute on function public.add_push_device, public.take_push, public.get_push_key,
  public.create_push_key, public.forget_push_device, public.begin_client_email,
  public.finish_client_email from public, anon, authenticated;
revoke execute on function private.announce_read, private.add_push_device, private.take_push,
  private.get_push_key, private.create_push_key, private.forget_push_device,
  private.begin_client_email, private.finish_client_email from public;
grant execute on function public.add_push_device, private.add_push_device,
  public.begin_client_email, private.begin_client_email to authenticated;
grant execute on function
  public.take_push, public.get_push_key, public.create_push_key, public.forget_push_device,
  private.take_push, private.get_push_key, private.create_push_key, private.forget_push_device,
  public.finish_client_email, private.finish_client_email to service_role;

-- Comments go to the editor's devices too. Unread ones on a project stay one
-- notification, sent again with the new count.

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
  do update set times = n.times + 1, created_at = now(), pushed = false; -- so the new count goes out
  return null;
end $$;

create or replace function private.take_push(p_project uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  taken public.notifications;
begin
  update public.notifications set pushed = true where id = (
    select id from public.notifications
    where project_id = p_project and not pushed and read_at is null
      and created_at > now() - interval '1 minute'
    order by created_at desc limit 1 for update skip locked)
  returning * into taken;
  if taken.id is null then
    return null;
  end if;
  return (
    select jsonb_build_object('project_id', p.id, 'kind', taken.kind, 'times', taken.times, 'title', p.title, 'client_name', p.client_name,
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

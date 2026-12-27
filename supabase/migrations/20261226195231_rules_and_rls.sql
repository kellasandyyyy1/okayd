-- Who can do what. Triggers hold for every caller, including the secret key
-- used by Edge Functions, which skips row level security.

-- Status rules ------------------------------------------------------------

create function private.guard_project() returns trigger
language plpgsql set search_path = '' as $$
declare
  is_owner boolean := coalesce((select auth.uid()) = old.owner_id, false);
  -- Edge Functions, after checking the client's token.
  is_client boolean := current_user = 'service_role' and (select auth.uid()) is null;
  allowed boolean;
begin
  new.updated_at := now();

  if new.owner_id <> old.owner_id then
    raise exception 'owner_is_fixed';
  end if;
  if new.amount <> old.amount and old.status <> 'draft' then
    raise exception 'amount_is_locked';
  end if;
  -- Always exactly what the client accepted, whoever writes it.
  if new.addons <> old.addons and new.addons <> (
    select coalesce(sum(c.fee), 0) from public.change_requests c
    where c.project_id = new.id and c.state in ('accepted', 'done')
  ) then
    raise exception 'addons_must_match_accepted_fees';
  end if;
  if new.status = old.status then
    return new;
  end if;

  allowed := case old.status::text || ' > ' || new.status::text
    when 'draft > brief_sent' then
      is_owner and exists (select 1 from public.briefs b where b.project_id = new.id)
    when 'brief_sent > draft' then is_owner -- take the brief back to edit it
    when 'brief_sent > brief_approved' then is_client
    when 'brief_approved > in_review' then
      is_owner and exists (select 1 from public.versions v where v.project_id = new.id)
    when 'in_review > approved' then
      is_client and new.approved_version_id is not null and not exists (
        select 1 from public.change_requests c
        where c.project_id = new.id and c.state in ('needs_fee', 'fee_offered', 'accepted'))
    when 'approved > payment_sent' then
      is_client and exists (
        select 1 from public.payments p where p.project_id = new.id and p.state = 'submitted')
    when 'payment_sent > approved' then -- payment rejected, client can try again
      is_owner and not exists (
        select 1 from public.payments p where p.project_id = new.id and p.state <> 'rejected')
    when 'payment_sent > paid' then
      is_owner and exists (
        select 1 from public.payments p where p.project_id = new.id and p.state = 'confirmed')
    else false
  end;

  if not coalesce(allowed, false) then
    raise exception 'status_change_not_allowed'
      using detail = old.status::text || ' to ' || new.status::text;
  end if;

  if new.status = 'approved' and old.status = 'in_review' then
    new.approved_at := now();
  elsif new.status = 'paid' then
    new.paid_at := now();
  end if;
  return new;
end $$;

create trigger guard_project before update on public.projects
  for each row execute function private.guard_project();

create function private.guard_new_project() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status <> 'draft' or new.addons <> 0 or new.approved_version_id is not null
    or new.approved_at is not null or new.paid_at is not null then
    raise exception 'new_projects_start_as_draft';
  end if;
  return new;
end $$;

create trigger guard_new_project before insert on public.projects
  for each row execute function private.guard_new_project();

-- Payments: only the owner decides, once, and the project follows ----------

create function private.guard_payment() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.state <> 'submitted' or new.state = 'submitted' then
    raise exception 'payment_already_reviewed';
  end if;
  if not exists (
    select 1 from public.projects p
    where p.id = old.project_id and p.owner_id = (select auth.uid())
  ) then
    raise exception 'only_the_owner_can_review_payments';
  end if;
  new.reviewed_at := now();
  return new;
end $$;

create trigger guard_payment before update on public.payments
  for each row execute function private.guard_payment();

create function private.guard_new_payment() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.state <> 'submitted' then
    raise exception 'new_payments_start_as_submitted';
  end if;
  return new;
end $$;

create trigger guard_new_payment before insert on public.payments
  for each row execute function private.guard_new_payment();

create function private.payment_reviewed() returns trigger
language plpgsql set search_path = '' as $$
begin
  update public.projects
  set status = case new.state when 'confirmed' then 'paid' else 'approved' end::public.project_status
  where id = new.project_id;
  return null;
end $$;

create trigger payment_reviewed after update on public.payments
  for each row execute function private.payment_reviewed();

-- Versions: numbered here, and checked against the file really in Storage ---

create function private.stored_file(bucket text, path text, project uuid, out type text, out size bigint)
language plpgsql stable set search_path = '' as $$
begin
  if split_part(path, '/', 1) <> project::text then
    raise exception 'file_belongs_to_another_project';
  end if;
  select o.metadata ->> 'mimetype', (o.metadata ->> 'size')::bigint into type, size
  from storage.objects o
  where o.bucket_id = bucket and o.name = path;
  if type is null or size is null or size = 0 then
    raise exception 'file_not_uploaded';
  end if;
end $$;

create function private.guard_version() returns trigger
language plpgsql set search_path = '' as $$
declare
  project_status public.project_status;
  file record;
begin
  if tg_op = 'INSERT' then
    -- The lock makes version numbers safe when two uploads finish together.
    select p.status into project_status from public.projects p where p.id = new.project_id for update;
    if project_status is null or project_status not in ('brief_approved', 'in_review') then
      raise exception 'versions_need_an_approved_brief';
    end if;
    if exists (
      select 1 from public.change_requests c
      where c.project_id = new.project_id and c.state in ('needs_fee', 'fee_offered')
    ) then
      raise exception 'fee_not_settled';
    end if;
    select coalesce(max(v.number), 0) + 1 into new.number
    from public.versions v where v.project_id = new.project_id;
    select * into file from private.stored_file('previews', new.preview_path, new.project_id);
    new.preview_type := file.type;
    new.preview_size := file.size;
  end if;

  if new.final_path is null then
    new.final_type := null;
    new.final_size := null;
  elsif tg_op = 'INSERT' or new.final_path is distinct from old.final_path then
    select * into file from private.stored_file('finals', new.final_path, new.project_id);
    new.final_type := file.type;
    new.final_size := file.size;
  end if;
  return new;
end $$;

create trigger guard_version before insert or update on public.versions
  for each row execute function private.guard_version();

create function private.version_added() returns trigger
language plpgsql set search_path = '' as $$
begin
  update public.projects set status = 'in_review'
  where id = new.project_id and status = 'brief_approved';
  update public.change_requests set state = 'done'
  where project_id = new.project_id and state = 'accepted';
  return null;
end $$;

create trigger version_added after insert on public.versions
  for each row execute function private.version_added();

-- Change requests: the editor sets the fee, only the client can accept it ----

create function private.guard_change_request() returns trigger
language plpgsql set search_path = '' as $$
declare
  is_owner boolean := exists (
    select 1 from public.projects p
    where p.id = old.project_id and p.owner_id = (select auth.uid()) and p.status = 'in_review');
  is_client boolean := current_user = 'service_role' and (select auth.uid()) is null;
  same_fee boolean := new.fee is not distinct from old.fee;
  allowed boolean;
begin
  allowed := case old.state::text || ' > ' || new.state::text
    when 'needs_fee > fee_offered' then is_owner and new.fee > 0
    when 'fee_offered > fee_offered' then is_owner and new.fee > 0
    when 'needs_fee > accepted' then is_owner and new.fee = 0 -- free of charge
    when 'needs_fee > declined' then is_client and same_fee
    when 'fee_offered > declined' then is_client and same_fee
    when 'fee_offered > accepted' then is_client and same_fee
    when 'accepted > done' then is_owner and same_fee and exists (
      select 1 from public.versions v join public.versions asked on asked.id = old.version_id
      where v.project_id = old.project_id and v.number > asked.number)
    else false
  end;
  if not coalesce(allowed, false) then
    raise exception 'change_request_not_allowed'
      using detail = old.state::text || ' to ' || new.state::text;
  end if;
  return new;
end $$;

create trigger guard_change_request before update on public.change_requests
  for each row execute function private.guard_change_request();

create function private.fee_accepted() returns trigger
language plpgsql set search_path = '' as $$
begin
  update public.projects p
  set addons = (
    select sum(c.fee) from public.change_requests c
    where c.project_id = p.id and c.state in ('accepted', 'done') and c.fee is not null)
  where p.id = new.project_id;
  return null;
end $$;

create trigger fee_accepted after update on public.change_requests
  for each row when (old.state = 'fee_offered' and new.state = 'accepted')
  execute function private.fee_accepted();

create function private.touch_brief() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger touch_brief before update on public.briefs
  for each row execute function private.touch_brief();

-- A profile for every new account -------------------------------------------

-- security definer: sign-up runs as the Auth service, which can't write here.
create function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 80));
  return new;
end $$;

create trigger create_profile after insert on auth.users
  for each row execute function private.create_profile();

-- Accounts made before this migration.
insert into public.profiles (id) select id from auth.users on conflict do nothing;

-- Privileges: start from nothing ---------------------------------------------

revoke all on all tables in schema public from anon, authenticated, service_role;
revoke execute on all functions in schema private from public;
-- Triggers run without this, but triggers call stored_file directly.
grant usage on schema private to authenticated, service_role;
grant execute on function private.stored_file to authenticated;

grant select on public.profiles, public.projects, public.briefs, public.versions,
  public.comments, public.change_requests, public.payments, public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant update (display_name, account_name, gcash_number, maya_number, bank_name, bank_account_number, qr_path)
  on public.profiles to authenticated;
grant insert (title, client_name, client_email, amount) on public.projects to authenticated;
grant update (title, client_name, client_email, amount, status) on public.projects to authenticated;
grant delete on public.projects to authenticated;
grant insert (project_id, goal, deliverables, reference_links, due_date, revisions_included)
  on public.briefs to authenticated;
grant update (goal, deliverables, reference_links, due_date, revisions_included)
  on public.briefs to authenticated;
grant insert (project_id, note, preview_path, final_path, final_name) on public.versions to authenticated;
grant update (final_path, final_name) on public.versions to authenticated;
grant insert (project_id, version_id, body, time_ms, pin_x, pin_y) on public.comments to authenticated;
grant update (resolved_at) on public.comments to authenticated;
grant update (state, fee) on public.change_requests to authenticated;
grant update (state, reject_reason) on public.payments to authenticated;

-- Edge Functions, acting for a client. No update on payments, no deletes.
grant select on public.profiles, public.projects, public.briefs, public.versions,
  public.comments, public.change_requests, public.payments to service_role;
grant update (status, approved_version_id, addons) on public.projects to service_role;
grant insert on public.comments, public.change_requests, public.payments to service_role;
grant update (state) on public.change_requests to service_role;
grant select on private.client_links to service_role;
grant select, insert, update, delete on private.rate_limits to service_role;

-- Row level security: editors see their own work, everyone else sees nothing --

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.briefs enable row level security;
alter table public.versions enable row level security;
alter table public.comments enable row level security;
alter table public.change_requests enable row level security;
alter table public.payments enable row level security;
alter table public.notifications enable row level security;
alter table private.client_links enable row level security;
alter table private.rate_limits enable row level security;

create policy "own profile: read" on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "own profile: edit" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "own projects: read" on public.projects for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "own projects: add" on public.projects for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "own projects: edit" on public.projects for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
-- Not while a client is waiting for an answer about money they sent.
create policy "own projects: delete" on public.projects for delete to authenticated
  using (owner_id = (select auth.uid()) and status <> 'payment_sent');

create policy "own briefs: read" on public.briefs for select to authenticated
  using (project_id in (select id from public.projects where owner_id = (select auth.uid())));
-- Only while draft, so the client approves exactly what they read.
create policy "own draft briefs: add" on public.briefs for insert to authenticated
  with check (project_id in (
    select id from public.projects where owner_id = (select auth.uid()) and status = 'draft'));
create policy "own draft briefs: edit" on public.briefs for update to authenticated
  using (project_id in (
    select id from public.projects where owner_id = (select auth.uid()) and status = 'draft'))
  with check (project_id in (
    select id from public.projects where owner_id = (select auth.uid()) and status = 'draft'));

create policy "own versions: read" on public.versions for select to authenticated
  using (project_id in (select id from public.projects where owner_id = (select auth.uid())));
create policy "own versions: add" on public.versions for insert to authenticated
  with check (project_id in (select id from public.projects where owner_id = (select auth.uid())));
create policy "own versions: edit" on public.versions for update to authenticated
  using (project_id in (select id from public.projects where owner_id = (select auth.uid())))
  with check (project_id in (select id from public.projects where owner_id = (select auth.uid())));

create policy "own comments: read" on public.comments for select to authenticated
  using (project_id in (select id from public.projects where owner_id = (select auth.uid())));
create policy "own comments: add" on public.comments for insert to authenticated
  with check (author = 'editor' and project_id in (
    select id from public.projects
    -- Approval closes the conversation for both sides.
    where owner_id = (select auth.uid()) and status in ('brief_sent', 'brief_approved', 'in_review')));
create policy "own comments: resolve" on public.comments for update to authenticated
  using (project_id in (select id from public.projects where owner_id = (select auth.uid())))
  with check (project_id in (select id from public.projects where owner_id = (select auth.uid())));

create policy "own change requests: read" on public.change_requests for select to authenticated
  using (project_id in (select id from public.projects where owner_id = (select auth.uid())));
create policy "own change requests: set fee" on public.change_requests for update to authenticated
  using (project_id in (select id from public.projects where owner_id = (select auth.uid())))
  with check (project_id in (select id from public.projects where owner_id = (select auth.uid())));

create policy "own payments: read" on public.payments for select to authenticated
  using (project_id in (select id from public.projects where owner_id = (select auth.uid())));
create policy "own payments: review" on public.payments for update to authenticated
  using (project_id in (select id from public.projects where owner_id = (select auth.uid())))
  with check (project_id in (select id from public.projects where owner_id = (select auth.uid())));

create policy "own notifications: read" on public.notifications for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "own notifications: mark as read" on public.notifications for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Saving a project ----------------------------------------------------------------

-- The project and its brief together, or neither. Runs as the editor, so the
-- policies and rules above still apply. p_id null makes a new project.
create function public.save_project(
  p_id uuid, p_title text, p_client_name text, p_client_email text, p_amount numeric,
  p_goal text, p_deliverables text, p_reference_links text, p_due_date date, p_revisions smallint
) returns uuid
language plpgsql set search_path = '' as $$
declare
  saved uuid;
begin
  if p_id is null then
    insert into public.projects (title, client_name, client_email, amount)
    values (p_title, p_client_name, p_client_email, p_amount) returning id into saved;
    insert into public.briefs (project_id, goal, deliverables, reference_links, due_date, revisions_included)
    values (saved, p_goal, p_deliverables, p_reference_links, p_due_date, p_revisions);
    return saved;
  end if;

  update public.projects
  set title = p_title, client_name = p_client_name, client_email = p_client_email, amount = p_amount
  where id = p_id and status = 'draft' returning id into saved;
  if saved is null then
    raise exception 'only_drafts_can_be_edited';
  end if;
  update public.briefs
  set goal = p_goal, deliverables = p_deliverables, reference_links = p_reference_links,
    due_date = p_due_date, revisions_included = p_revisions
  where project_id = p_id;
  return saved;
end $$;

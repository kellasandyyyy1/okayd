-- The client side. Clients have no database access: the "client" Edge Function
-- checks their token, then calls the client_* functions below with the secret key.

-- For the editor: the private link ------------------------------------------------
-- security definer throughout: editors can't touch client_links or Vault themselves,
-- so each function checks that the caller owns the project.

-- The project's token, or null when it has no link.
create function private.get_client_link(p_project uuid) returns text
language sql stable security definer set search_path = '' as $$
  select s.decrypted_secret
  from private.client_links l
  join public.projects p on p.id = l.project_id and p.owner_id = (select auth.uid())
  join vault.decrypted_secrets s on s.id = l.secret_id
  where l.project_id = p_project
$$;

-- Returns the current token, making one first if needed.
create function private.create_client_link(p_project uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  token text;
begin
  -- The lock stops two clicks making two links.
  perform 1 from public.projects p
  where p.id = p_project and p.owner_id = (select auth.uid()) for update;
  if not found then
    raise exception 'project_not_found';
  end if;
  token := private.get_client_link(p_project);
  if token is null then
    -- Two random UUIDs: 64 hex characters, 244 random bits.
    token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    insert into private.client_links (project_id, token_hash, secret_id)
    values (p_project, encode(sha256(token::bytea), 'hex'), vault.create_secret(token));
  end if;
  return token;
end $$;

-- The link stops working at once. Making a new one gives a different token.
create function private.revoke_client_link(p_project uuid) returns void
language sql security definer set search_path = '' as $$
  delete from private.client_links l using public.projects p
  where l.project_id = p_project and p.id = l.project_id and p.owner_id = (select auth.uid())
$$;

-- Also runs when a project is deleted.
create function private.forget_token() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from vault.secrets where id = old.secret_id;
  -- Closes the page for anyone who has the old link open.
  perform realtime.send('{}'::jsonb, 'changed', 'client:' || old.token_hash, true);
  return null;
end $$;

create trigger forget_token after delete on private.client_links
  for each row execute function private.forget_token();

create function public.get_client_link(p_project uuid) returns text
language sql stable set search_path = '' as $$ select private.get_client_link(p_project) $$;
create function public.create_client_link(p_project uuid) returns text
language sql set search_path = '' as $$ select private.create_client_link(p_project) $$;
create function public.revoke_client_link(p_project uuid) returns void
language sql set search_path = '' as $$ select private.revoke_client_link(p_project) $$;

-- For the Edge Function -----------------------------------------------------------

-- True while the key is within its limit. Counts the call either way.
create function private.within_limit(p_key text, p_max integer, p_window interval) returns boolean
language plpgsql set search_path = '' as $$
declare
  total integer;
begin
  insert into private.rate_limits as r (key) values (p_key)
  on conflict (key) do update set
    hits = case when r.window_start < now() - p_window then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - p_window then now() else r.window_start end
  returning hits into total;
  if random() < 0.01 then
    delete from private.rate_limits where window_start < now() - interval '1 day';
  end if;
  return total <= p_max;
end $$;

-- Checks the token and the rate limit. Returns errors instead of raising them,
-- because an exception would roll back the count.
create function public.client_authorize(p_token_hash text, p_action text, p_ip_hash text) returns jsonb
language plpgsql set search_path = '' as $$
declare
  project uuid;
  ok boolean;
begin
  if not private.within_limit('ip:' || p_ip_hash, 120, interval '1 minute') then
    return '{"error": "rate_limited"}';
  end if;

  select l.project_id into project
  from private.client_links l join public.projects p on p.id = l.project_id
  where l.token_hash = p_token_hash and p.status <> 'draft';
  if project is null then
    return '{"error": "not_found"}';
  end if;

  ok := case p_action
    when 'view' then private.within_limit(project || ':view', 60, interval '1 minute')
    when 'comment' then private.within_limit(project || ':comment', 10, interval '1 minute')
    when 'approve_brief' then private.within_limit(project || ':decide', 10, interval '1 minute')
    when 'approve_version' then private.within_limit(project || ':decide', 10, interval '1 minute')
    when 'request_changes' then private.within_limit(project || ':decide', 10, interval '1 minute')
    when 'answer_fee' then private.within_limit(project || ':decide', 10, interval '1 minute')
    when 'submit_payment' then private.within_limit(project || ':payment', 10, interval '1 hour')
    when 'download' then private.within_limit(project || ':download', 20, interval '1 hour')
    else false
  end;
  if not ok then
    return '{"error": "rate_limited"}';
  end if;
  return jsonb_build_object('project_id', project);
end $$;

-- Everything the client may see. The Edge Function swaps preview and QR paths for
-- signed URLs. Final paths, receipts and the client's email are never included.
create function public.client_view(p_project uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    -- The channel that says when to look again. Changes with the link.
    'live', (select 'client:' || l.token_hash from private.client_links l where l.project_id = p.id),
    'title', p.title,
    'client_name', p.client_name,
    'editor_name', e.display_name,
    'amount', p.amount,
    'addons', p.addons,
    'total', p.total,
    'status', p.status,
    'rounds_left', (
      select greatest(b.revisions_included - (
        select count(*) from public.change_requests c where c.project_id = p.id and c.included), 0)
      from public.briefs b where b.project_id = p.id),
    'change_request', (
      select jsonb_build_object('state', c.state, 'fee', c.fee, 'included', c.included)
      from public.change_requests c where c.project_id = p.id order by c.created_at desc limit 1),
    'approved_version_id', p.approved_version_id,
    'brief', (
      select jsonb_build_object('goal', b.goal, 'deliverables', b.deliverables,
        'reference_links', b.reference_links, 'due_date', b.due_date,
        'revisions_included', b.revisions_included)
      from public.briefs b where b.project_id = p.id),
    'versions', (
      select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'number', v.number, 'note', v.note,
        'preview_path', v.preview_path, 'preview_type', v.preview_type,
        'created_at', v.created_at) order by v.number desc), '[]')
      from public.versions v where v.project_id = p.id),
    'comments', (
      select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'version_id', c.version_id,
        'author', c.author, 'body', c.body, 'time_ms', c.time_ms, 'pin_x', c.pin_x, 'pin_y', c.pin_y,
        'resolved_at', c.resolved_at, 'created_at', c.created_at) order by c.created_at), '[]')
      from public.comments c where c.project_id = p.id),
    'payment', (
      select jsonb_build_object('method', y.method, 'reference', y.reference, 'state', y.state,
        'reject_reason', y.reject_reason, 'submitted_at', y.submitted_at)
      from public.payments y where y.project_id = p.id order by y.submitted_at desc limit 1),
    'pay_to', case when p.status in ('approved', 'payment_sent') then
      jsonb_build_object('account_name', e.account_name, 'gcash_number', e.gcash_number,
        'maya_number', e.maya_number, 'bank_name', e.bank_name,
        'bank_account_number', e.bank_account_number, 'qr_path', e.qr_path) end,
    'final_ready', p.status = 'paid' and exists (
      select 1 from public.versions v where v.id = p.approved_version_id and v.final_path is not null)
  )
  from public.projects p join public.profiles e on e.id = p.owner_id
  where p.id = p_project
$$;

create function public.client_comment(
  p_project uuid, p_version uuid, p_body text, p_time_ms integer, p_pin_x real, p_pin_y real
) returns uuid
language plpgsql set search_path = '' as $$
declare
  current_status public.project_status;
  new_id uuid;
begin
  select status into current_status from public.projects where id = p_project for share;
  if not coalesce((p_version is null and current_status = 'brief_sent')
    or (p_version is not null and current_status = 'in_review'), false) then
    raise exception 'comments_are_closed';
  end if;
  insert into public.comments (project_id, version_id, author, body, time_ms, pin_x, pin_y)
  values (p_project, p_version, 'client', p_body, p_time_ms, p_pin_x, p_pin_y)
  returning id into new_id;
  return new_id;
end $$;

create function public.client_approve_brief(p_project uuid) returns void
language sql set search_path = '' as $$
  update public.projects set status = 'brief_approved' where id = p_project
$$;

create function public.client_approve_version(p_project uuid, p_version uuid) returns void
language plpgsql set search_path = '' as $$
declare
  latest uuid;
begin
  -- Same lock as adding a version, so a newer one can't slip in unseen.
  perform 1 from public.projects where id = p_project for update;
  select id into latest from public.versions
  where project_id = p_project order by number desc limit 1;
  if latest is distinct from p_version then
    raise exception 'newer_version_available';
  end if;
  -- Approving drops an extra round that was never agreed on.
  update public.change_requests set state = 'declined'
  where project_id = p_project and state in ('needs_fee', 'fee_offered');
  if exists (
    select 1 from public.change_requests where project_id = p_project and state = 'accepted'
  ) then
    raise exception 'changes_in_progress';
  end if;
  update public.projects set status = 'approved', approved_version_id = p_version where id = p_project;
end $$;

-- Uses one round. With none left, the editor has to set a fee first. p_note is
-- optional when the client already left comments on this version.
create function public.client_request_changes(p_project uuid, p_version uuid, p_note text) returns void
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

  if p_note is not null then
    insert into public.comments (project_id, version_id, author, body)
    values (p_project, p_version, 'client', p_note);
  elsif not exists (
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
end $$;

-- p_fee is the fee the client was looking at, in case the editor just changed it.
create function public.client_answer_fee(p_project uuid, p_accept boolean, p_fee numeric) returns void
language plpgsql set search_path = '' as $$
declare
  request public.change_requests;
begin
  perform 1 from public.projects where id = p_project for update;
  select * into request from public.change_requests
  where project_id = p_project and state = 'fee_offered';
  if request.id is null or request.fee <> p_fee then
    raise exception 'fee_changed';
  end if;
  update public.change_requests
  set state = case when p_accept then 'accepted' else 'declined' end::public.change_state
  where id = request.id;
end $$;

-- The amount comes from the project, not from the client. A reference number or
-- receipt this editor already got is refused once, as a warning: p_send_anyway
-- lets it through, and the editor sees the match.
create function public.client_submit_payment(
  p_project uuid, p_method public.payment_method, p_reference text,
  p_receipt_path text, p_receipt_hash text, p_send_anyway boolean
) returns void
language plpgsql set search_path = '' as $$
declare
  project public.projects;
  payment public.payments;
begin
  select * into project from public.projects where id = p_project for update;
  if project.status is distinct from 'approved' then
    raise exception 'payment_not_expected';
  end if;
  if split_part(p_receipt_path, '/', 1) <> p_project::text then
    raise exception 'file_belongs_to_another_project';
  end if;
  insert into public.payments (project_id, amount, method, reference, receipt_path, receipt_hash)
  values (p_project, project.total, p_method, btrim(p_reference), p_receipt_path, p_receipt_hash)
  returning * into payment;
  if not p_send_anyway and exists (
    select 1 from public.payments y join public.projects p on p.id = y.project_id
    where p.owner_id = project.owner_id and y.id <> payment.id
      and (y.reference_key = payment.reference_key or y.receipt_hash = payment.receipt_hash)
  ) then
    raise exception 'payment_sent_before'; -- also undoes the insert
  end if;
  update public.projects set status = 'payment_sent' where id = p_project;
end $$;

-- No row unless the project is paid, so there is no path to sign.
create function public.client_final_file(p_project uuid) returns table (path text, name text)
language sql stable set search_path = '' as $$
  select v.final_path, v.final_name
  from public.projects p join public.versions v on v.id = p.approved_version_id
  where p.id = p_project and p.status = 'paid' and v.final_path is not null
$$;

-- Notifications ------------------------------------------------------------------
-- security definer: these run while a client or editor changes something else, and
-- neither may write here. Triggers only, so nobody can call them directly.

create function private.notify_editor() returns trigger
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
  if what is null then
    return null;
  end if;
  -- One click can do several things, like a note plus a request. Keep the last.
  delete from public.notifications n
  where n.project_id = project and n.read_at is null and n.kind <> what and n.created_at = now();
  insert into public.notifications as n (owner_id, project_id, kind)
  select p.owner_id, p.id, what from public.projects p where p.id = project
  on conflict (project_id) where kind = 'comment' and read_at is null
  do update set times = n.times + 1, created_at = now();
  return null;
end $$;

create trigger notify_editor after update on public.projects
  for each row when (old.status <> new.status) execute function private.notify_editor();
create trigger notify_editor after insert on public.comments
  for each row execute function private.notify_editor();
create trigger notify_editor after insert or update on public.change_requests
  for each row execute function private.notify_editor();

-- Live updates ---------------------------------------------------------------------
-- An empty "changed" message, so open pages know to load again through the usual
-- checks. Nothing about the project travels on the channel itself.

create function private.announce() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  project uuid;
begin
  if tg_table_name = 'projects' then
    project := new.id;
  else
    project := new.project_id;
  end if;
  perform realtime.send('{}'::jsonb, 'changed', 'editor:' || p.owner_id, true)
  from public.projects p where p.id = project;
  perform realtime.send('{}'::jsonb, 'changed', 'client:' || l.token_hash, true)
  from private.client_links l where l.project_id = project;
  return null;
end $$;

create trigger announce after update on public.projects
  for each row execute function private.announce();
create trigger announce after insert or update on public.versions
  for each row execute function private.announce();
create trigger announce after insert or update on public.comments
  for each row execute function private.announce();
create trigger announce after insert or update on public.change_requests
  for each row execute function private.announce();
create trigger announce after insert or update on public.payments
  for each row execute function private.announce();

-- Listening only. With no insert policy, nobody can send on these channels.
create policy "editors hear their own projects" on realtime.messages for select to authenticated
  using (extension = 'broadcast' and (select realtime.topic()) = 'editor:' || (select auth.uid()));
-- The channel name holds the hash of a 244-bit token, and only the link reveals it.
create policy "clients hear the project they hold a link to" on realtime.messages for select to anon, authenticated
  using (extension = 'broadcast' and (select realtime.topic()) ~ '^client:[0-9a-f]{64}$');

revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on function private.get_client_link, private.create_client_link,
  private.revoke_client_link, private.forget_token, private.within_limit,
  private.notify_editor, private.announce from public;
grant execute on function public.save_project,
  public.get_client_link, public.create_client_link, public.revoke_client_link,
  private.get_client_link, private.create_client_link, private.revoke_client_link to authenticated;
grant execute on function private.within_limit, public.client_authorize, public.client_view,
  public.client_request_changes, public.client_answer_fee,
  public.client_comment, public.client_approve_brief, public.client_approve_version,
  public.client_submit_payment, public.client_final_file to service_role;

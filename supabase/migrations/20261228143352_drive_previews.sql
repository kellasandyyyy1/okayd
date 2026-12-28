-- A preview can be a Google Drive file instead of an uploaded one. Drive's own
-- player shows it, so only its exact address for that is accepted.

alter table public.versions
  alter column preview_path drop not null,
  alter column preview_size drop not null,
  add column preview_link text check (
    preview_link ~ '^https://drive[.]google[.]com/file/d/[A-Za-z0-9_-]{20,100}/preview([?]resourcekey=[A-Za-z0-9_-]{1,60})?$'),
  add constraint versions_one_preview check (num_nonnulls(preview_path, preview_link) = 1);

grant insert (preview_link) on public.versions to authenticated;

create or replace function private.guard_version() returns trigger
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
    if new.preview_link is not null then
      -- A link has no file to recognize a repeated request by.
      if exists (
        select 1 from public.versions v
        where v.project_id = new.project_id and v.number = new.number - 1
          and v.preview_link = new.preview_link and v.created_at > now() - interval '1 minute'
      ) then
        raise exception 'version_already_added';
      end if;
      new.preview_type := 'link/drive';
      new.preview_size := null;
    else
      select * into file from private.stored_file('previews', new.preview_path, new.project_id);
      new.preview_type := file.type;
      new.preview_size := file.size;
    end if;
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

create or replace function public.client_view(p_project uuid) returns jsonb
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
        'preview_path', v.preview_path, 'preview_link', v.preview_link, 'preview_type', v.preview_type,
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

-- Buckets, with their size and type limits, are in supabase/config.toml. All are private.
-- Files are named <project id>/<random uuid>.<extension>. There are no edit or delete
-- policies, so a preview can't be swapped after the client has seen it. The
-- "delete-project" Edge Function removes a project's files.

create policy "own previews: upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'previews'
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{2,5}$'
    and (storage.foldername(name))[1] in (
      select id::text from public.projects
      where owner_id = (select auth.uid()) and status in ('brief_approved', 'in_review'))
  );

create policy "own finals: upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'finals'
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{2,5}$'
    and (storage.foldername(name))[1] in (
      select id::text from public.projects
      where owner_id = (select auth.uid())
        and status in ('brief_approved', 'in_review', 'approved', 'payment_sent', 'paid'))
  );

-- Receipts are uploaded only by the "client" Edge Function.
create policy "own files: read" on storage.objects for select to authenticated
  using (
    bucket_id in ('previews', 'finals', 'receipts')
    and (storage.foldername(name))[1] in (
      select id::text from public.projects where owner_id = (select auth.uid()))
  );

-- QR codes are named <editor id>/<random uuid>.<extension>.
create policy "own qr: read" on storage.objects for select to authenticated
  using (bucket_id = 'payment-qr' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own qr: upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'payment-qr'
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{2,5}$'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "own qr: delete" on storage.objects for delete to authenticated
  using (bucket_id = 'payment-qr' and (storage.foldername(name))[1] = (select auth.uid())::text);

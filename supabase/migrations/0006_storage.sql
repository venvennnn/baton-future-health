-- Private import bucket. Path is org_id/filename. Admins of that organisation upload.
-- Skipped by the local RLS test when the storage schema is not present.
-- TODO(team): confirm onshore hosting (ADHICS) before any real pilot.

insert into storage.buckets (id, name, public)
values ('imports', 'imports', false)
on conflict (id) do nothing;

create policy imports_read on storage.objects for select to authenticated
  using (
    bucket_id = 'imports'
    and public.has_role(((storage.foldername(name))[1])::uuid, 'admin')
  );

create policy imports_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'imports'
    and public.has_role(((storage.foldername(name))[1])::uuid, 'admin')
  );

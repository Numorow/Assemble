-- Phase 8 (complete the profile): public avatars bucket + RLS, and seed
-- common licence/ticket types. Apply to the assemble project
-- (llflmhsvlbvehwetmcpc) via the management MCP `apply_migration`, the Supabase
-- SQL editor, or `supabase db push`. Idempotent.

-- 1. Public avatars bucket for profile photos.
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;

-- 2. Storage RLS: authenticated users may write only within their own
--    {auth.uid()}/ folder; the bucket is public so reads need no policy.
drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 3. Seed common AU licence / ticket types (idempotent by name).
insert into licence_types (name, active)
select v.name, true
from (values
  ('White Card'),
  ('High Risk Work Licence'),
  ('Forklift (LF)'),
  ('Telehandler'),
  ('Working at Heights'),
  ('First Aid'),
  ('Driver Licence')
) as v(name)
where not exists (select 1 from licence_types lt where lt.name = v.name);

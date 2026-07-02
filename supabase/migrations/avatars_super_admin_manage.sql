-- Super admins can manage any user's avatar (set crew photos from the admin
-- employee page). Permissive policies OR with the own-folder ones in
-- profile_avatars_and_licence_types.sql, so self-service upload is unchanged.

create policy "avatars_super_admin_insert"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and public.is_super_admin());

create policy "avatars_super_admin_update"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and public.is_super_admin());

create policy "avatars_super_admin_delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and public.is_super_admin());

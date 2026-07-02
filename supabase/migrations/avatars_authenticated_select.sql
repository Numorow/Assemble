-- The avatars bucket had no SELECT policy (documents/chat-attachments both do).
-- Storage uploads INSERT ... RETURNING, and RETURNING requires the new row to
-- pass a SELECT policy — so every avatar upload failed with an RLS violation.
-- Reads are public via the CDN anyway (public bucket), so authenticated
-- SELECT on this bucket exposes nothing new.
create policy "avatars_select_authenticated"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars');

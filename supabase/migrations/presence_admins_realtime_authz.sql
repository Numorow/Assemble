-- Realtime Authorization for the admin presence channel (admin dashboard
-- "Team" widget). Restricts who may receive/send presence state on the fixed
-- "presence:admins" topic to super_admin/admin (matching is_admin(), the same
-- boundary already used for documents/licences RLS), following the same
-- shape as the existing chat broadcast policies below (verified against the
-- live project's actual realtime.messages policies before writing this):
--
--   room_members_can_receive_broadcasts: extension = 'broadcast' and is_room_member(...)
--   room_members_can_send_broadcasts:    extension = 'broadcast' and is_room_member(...)
--
-- Presence uses extension = 'presence' instead of 'broadcast'; the topic is a
-- fixed literal ("presence:admins") rather than a per-room id, so it's
-- compared directly instead of parsed out of realtime.topic().

drop policy if exists "admins_can_receive_presence" on realtime.messages;
create policy "admins_can_receive_presence"
  on realtime.messages for select to authenticated
  using (
    extension = 'presence'
    and realtime.topic() = 'presence:admins'
    and is_admin()
  );

drop policy if exists "admins_can_send_presence" on realtime.messages;
create policy "admins_can_send_presence"
  on realtime.messages for insert to authenticated
  with check (
    extension = 'presence'
    and realtime.topic() = 'presence:admins'
    and is_admin()
  );

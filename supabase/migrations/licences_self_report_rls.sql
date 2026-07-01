-- Tighten licences RLS for employee self-report (licence uploads feature).
-- The existing licences_insert/licences_update policies (applied out-of-band,
-- not present in any prior local migration) permit an employee to write
-- verified = true on their own row -- i.e. self-verification is currently
-- possible. This migration closes that gap:
--   * insert: employees may only insert their own rows with verified = false
--   * update: admin-only (employees can't edit in place; delete + re-add instead)
--   * delete: widened so employees may remove their own still-unverified
--     self-reports (undo a mistake); once verified, only an admin can remove it.
-- documents / storage.objects RLS already correctly scopes by
-- owner_employee_id/current_employee_id() and is_admin() -- verified via
-- get_advisors + pg_policies inspection against the live project, no change
-- needed there.

drop policy if exists "licences_insert" on public.licences;
create policy "licences_insert"
  on public.licences for insert to authenticated
  with check (
    (employee_id = current_employee_id() and verified = false) or is_admin()
  );

drop policy if exists "licences_update" on public.licences;
create policy "licences_update"
  on public.licences for update to authenticated
  using (is_admin())
  with check (is_admin());

drop policy if exists "licences_delete_admin" on public.licences;
create policy "licences_delete_own_unverified_or_admin"
  on public.licences for delete to authenticated
  using (
    (employee_id = current_employee_id() and verified = false) or is_admin()
  );

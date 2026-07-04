-- Super-admin permanent user deletion.
--
-- The existing delete path refuses anyone with shift/timesheet/clock history
-- (those FKs are ON DELETE NO ACTION). A super admin can now force-delete such
-- a user: this function DETACHES the operational + audit history (nulls the
-- person's references so the records survive, unlinked) so the subsequent
-- auth-user deletion cascade is unblocked. The auth user itself is removed by
-- the delete-employee edge function (service role, the blessed path).
--
-- Runs in the CALLER's context (invoked with the super admin's JWT) so the
-- guard_locked_shift / guard_locked_timesheet triggers see is_admin() = true
-- and permit nulling references on locked/exported rows. self-gated to
-- super_admin; refuses self-deletion.
create or replace function public.detach_user_for_deletion(p_employee_id uuid)
returns uuid
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_profile uuid;
begin
  if not public.has_role(array['super_admin']::public.user_role[]) then
    raise exception 'Only a super admin can permanently delete a user' using errcode = '42501';
  end if;

  select profile_id into v_profile from public.employees where id = p_employee_id;

  if v_profile is not null and v_profile = auth.uid() then
    raise exception 'You cannot delete your own account' using errcode = '42501';
  end if;

  -- Operational history keyed by the employee record (kept, unlinked).
  update public.shifts set assigned_employee_id = null where assigned_employee_id = p_employee_id;
  update public.timesheets set employee_id = null where employee_id = p_employee_id;
  update public.clock_entries set employee_id = null where employee_id = p_employee_id;

  -- Actor / created-by / approver references keyed by the profile (kept, unlinked)
  -- so the auth.users -> profiles cascade is not blocked by NO ACTION FKs.
  if v_profile is not null then
    update public.shifts set created_by = null where created_by = v_profile;
    update public.clock_entries set edited_by = null where edited_by = v_profile;
    update public.documents set uploaded_by = null where uploaded_by = v_profile;
    update public.timesheets set approved_by = null where approved_by = v_profile;
    update public.timesheets set site_lead_confirmed_by = null where site_lead_confirmed_by = v_profile;
    update public.events set created_by = null where created_by = v_profile;
    update public.events set site_lead_id = null where site_lead_id = v_profile;
    update public.events set project_manager_id = null where project_manager_id = v_profile;
    update public.role_assignments set granted_by = null where granted_by = v_profile;
    update public.audit_logs set actor_id = null where actor_id = v_profile;
    update public.timesheet_audit set actor_id = null where actor_id = v_profile;
    update public.shift_audit set actor_id = null where actor_id = v_profile;
    update public.chat_messages set sender_id = null where sender_id = v_profile;
    update public.chat_rooms set created_by = null where created_by = v_profile;
    update public.chat_pinned_messages set pinned_by = null where pinned_by = v_profile;
  end if;

  return v_profile;
end;
$$;

revoke execute on function public.detach_user_for_deletion(uuid) from public, anon;
grant execute on function public.detach_user_for_deletion(uuid) to authenticated;

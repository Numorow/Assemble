-- Defense-in-depth lockdown on role_assignments:
--  1. Only super_admin (not plain admin) may insert/update/delete role rows.
--  2. Nobody — including super_admin — may target their own user_id.
-- Prior state (replaced by this migration):
--   role_assignments_insert_admin: INSERT WITH CHECK (is_admin())
--   role_assignments_delete_admin: DELETE USING (is_admin())
--   (no UPDATE policy existed at all — updates were denied by default)
-- App-layer enforcement also exists in
-- app/(admin)/admin/employees/actions.ts::upgradeUserRole(); this migration
-- enforces the same rules at the DB layer so they hold even via a direct
-- REST/console call that bypasses the server action.

create or replace function public.is_super_admin()
returns boolean
language plpgsql
stable security definer
set search_path = ''
as $$
begin
  return public.has_role(array['super_admin']::public.user_role[]);
end;
$$;

drop policy if exists "role_assignments_insert_admin" on public.role_assignments;
create policy "role_assignments_insert_super_admin"
  on public.role_assignments for insert to authenticated
  with check (public.is_super_admin());

drop policy if exists "role_assignments_delete_admin" on public.role_assignments;
create policy "role_assignments_delete_super_admin"
  on public.role_assignments for delete to authenticated
  using (public.is_super_admin());

drop policy if exists "role_assignments_update_super_admin" on public.role_assignments;
create policy "role_assignments_update_super_admin"
  on public.role_assignments for update to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- Self-target guard trigger: nobody may write a role_assignments row
-- targeting their own auth.uid(), even a super_admin. Changing your own
-- role requires going around RLS entirely (service role / SQL editor),
-- which is the intended, audited, manual break-glass escape hatch — a
-- pure service-role call has no user JWT, so auth.uid() is null there and
-- this trigger does not block it.
create or replace function public.prevent_self_role_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('INSERT', 'UPDATE') and new.user_id = auth.uid() then
    raise exception 'Cannot modify your own role assignment';
  end if;
  if tg_op = 'DELETE' and old.user_id = auth.uid() then
    raise exception 'Cannot modify your own role assignment';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

drop trigger if exists prevent_self_role_change on public.role_assignments;
create trigger prevent_self_role_change
  before insert or update or delete on public.role_assignments
  for each row execute function public.prevent_self_role_change();

-- Postgres grants EXECUTE to PUBLIC by default on new functions (cascades to
-- anon). has_role()/is_admin() are explicitly restricted to
-- authenticated/postgres/service_role only — match that pattern here.
revoke execute on function public.is_super_admin() from public;
revoke execute on function public.is_super_admin() from anon;
grant execute on function public.is_super_admin() to authenticated;

-- prevent_self_role_change() is a trigger function only, invoked by the
-- trigger mechanism (with the function owner's privileges, since it's
-- SECURITY DEFINER) — no role needs a direct EXECUTE grant on it.
revoke execute on function public.prevent_self_role_change() from public;
revoke execute on function public.prevent_self_role_change() from anon;
revoke execute on function public.prevent_self_role_change() from authenticated;

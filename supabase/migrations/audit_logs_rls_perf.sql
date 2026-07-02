-- Applied to production 2026-07-02 (migration: audit_logs_rls_perf).
-- Perf: merge the two permissive INSERT policies into one and wrap auth
-- functions in scalar subselects so they are evaluated once per statement
-- instead of once per row (advisor lints 0003 + 0006).
drop policy if exists "audit_logs_insert_admin" on public.audit_logs;
drop policy if exists "audit_logs_insert_own_auth_event" on public.audit_logs;

create policy "audit_logs_insert"
on public.audit_logs
for insert
to authenticated
with check (
  (select public.is_admin())
  or (entity_type = 'auth' and actor_id = (select auth.uid()))
);

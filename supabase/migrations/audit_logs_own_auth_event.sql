-- Allow any authenticated user to insert their own "auth" entity audit row
-- (login success events), even before they hold any admin role. The
-- existing audit_logs_insert_admin policy requires is_admin(), which a
-- freshly-authenticated employee won't have — this adds a narrowly-scoped
-- companion policy limited to entity_type='auth' rows about themselves.
-- Failed logins are intentionally NOT logged this way — Supabase's own
-- built-in Auth Logs already capture every failed attempt server-side,
-- more reliably than a client-side call that a bypassing client could skip.
create policy "audit_logs_insert_own_auth_event" on public.audit_logs
  for insert to authenticated
  with check (entity_type = 'auth' and actor_id = auth.uid());

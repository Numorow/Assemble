-- Applied to production 2026-07-03 (migration: agent_settings_grants).
-- Fix: Kyro's toggles were unreadable/unwritable in the app. app_settings had
-- an RLS policy (agent_settings_access) but the authenticated role never had
-- table-level GRANTs — the table was hardened in Phase 5 because it stores
-- push secrets (vapid_private_key, push_webhook_secret), and policies don't
-- work without grants. Grant table access AND narrow the policy to ONLY the
-- agent keys, so the push secrets stay invisible to the API even for admins
-- (server-side SECURITY DEFINER readers of the other keys are unaffected).

grant select, insert, update on public.app_settings to authenticated;

drop policy if exists "app_settings_admin" on public.app_settings;

create policy "app_settings_agent_admin"
on public.app_settings
for all
to authenticated
using (
  (select public.is_admin())
  and key in ('agent_enabled', 'agent_character_enabled',
              'agent_email_admins_enabled', 'agent_profile_id')
)
with check (
  (select public.is_admin())
  and key in ('agent_enabled', 'agent_character_enabled',
              'agent_email_admins_enabled', 'agent_profile_id')
);

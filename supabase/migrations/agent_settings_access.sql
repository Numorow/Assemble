-- Applied to production 2026-07-03 (migration: agent_settings_access).
-- Kyro agent (Phase 8) follow-up: app_settings had RLS enabled with NO
-- policies (deny-all via the API — advisor lint 0008), so the agent toggles
-- seeded by agent_core were unreadable/unwritable even for admins. Give
-- admins full access, and expose the single global kill-switch to any
-- signed-in user via a SECURITY DEFINER accessor (the @kyro mention flow can
-- be triggered by crew, who must not read app_settings directly).

create policy "app_settings_admin"
on public.app_settings
for all
to authenticated
using ( (select public.is_admin()) )
with check ( (select public.is_admin()) );

create or replace function public.agent_is_enabled()
returns boolean
language sql stable security definer
set search_path to ''
as $$
  select coalesce(
    (select value from public.app_settings where key = 'agent_enabled') = 'true',
    false
  )
$$;

revoke execute on function public.agent_is_enabled() from public, anon;
grant execute on function public.agent_is_enabled() to authenticated;

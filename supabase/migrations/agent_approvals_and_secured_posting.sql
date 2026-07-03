-- Applied to production 2026-07-03 (migration: agent_approvals_and_secured_posting).
-- Kyro Phase 2, part 1: server-enforced approvals + secured bot posting.
--
-- 1. agent_approvals — one row per consequential action Kyro proposes in the
--    panel. The model can only ever create a PENDING row; execution happens
--    server-side from the STORED input when the admin clicks Confirm, so a
--    prompt-injected "the user said yes" can never mutate anything.
--
-- 2. post_agent_message v2 — requires a posting secret known only to the app
--    server (env AGENT_POST_SECRET), compared inside the SECURITY DEFINER body
--    against the app_settings row 'agent_post_secret', which is invisible to
--    the API (the agent-keys policy excludes it; the definer reads as table
--    owner). The secret VALUE is set operationally (execute_sql + env), never
--    committed. Closes the Phase-1 limitation where any active room member
--    could put words in Kyro's mouth by calling the RPC directly.

create table public.agent_approvals (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.agent_conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  tool_use_id text not null unique,
  tool_name text not null,
  input jsonb not null,
  status text not null default 'pending'
    check (status in ('pending','executed','failed','cancelled')),
  result jsonb,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index agent_approvals_conversation_idx
  on public.agent_approvals (conversation_id, created_at);

alter table public.agent_approvals enable row level security;

create policy "agent_approvals_owner"
on public.agent_approvals
for all
to authenticated
using ( user_id = (select auth.uid()) and (select public.is_admin()) )
with check ( user_id = (select auth.uid()) and (select public.is_admin()) );

drop function if exists public.post_agent_message(uuid, text);

create or replace function public.post_agent_message(
  p_room_id uuid,
  p_body text,
  p_secret text
)
returns uuid
language plpgsql security definer
set search_path to ''
as $$
declare
  v_id uuid;
  v_secret text;
begin
  select value into v_secret from public.app_settings where key = 'agent_post_secret';
  if v_secret is null or p_secret is distinct from v_secret then
    raise exception 'invalid posting secret';
  end if;
  if p_body is null or length(btrim(p_body)) = 0 then
    raise exception 'empty message';
  end if;
  if length(p_body) > 4000 then
    p_body := left(p_body, 3997) || '…';
  end if;
  if not (public.is_admin() or public.is_room_member(p_room_id)) then
    raise exception 'not a room member';
  end if;
  if not public.agent_is_room_member(p_room_id) then
    raise exception 'agent not in this room';
  end if;
  if exists (select 1 from public.chat_rooms where id = p_room_id and is_archived) then
    raise exception 'room archived';
  end if;

  insert into public.chat_messages (room_id, sender_id, body)
  values (p_room_id, public.agent_profile_id(), p_body)
  returning id into v_id;
  return v_id;
end $$;

revoke execute on function public.post_agent_message(uuid, text, text) from public, anon;
grant execute on function public.post_agent_message(uuid, text, text) to authenticated;

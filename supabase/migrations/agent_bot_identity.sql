-- Applied to production 2026-07-03 (migration: agent_bot_identity).
-- Kyro agent (Phase 8), part 2 of 2: the bot's auth user + profile, and the
-- SECURITY DEFINER RPCs that let admins toggle Kyro into chat rooms and let
-- the server post replies AS Kyro without a service-role key in the app.
--
-- The bot is a real auth user (fixed UUID) so chat_messages.sender_id and
-- chat_members.user_id FKs + the existing profile join in MESSAGE_SELECT work
-- unchanged. It can never sign in: random bcrypt password, no roles, no
-- employee row. If a future Supabase/GoTrue version rejects this direct
-- insert, fall back to a one-time auth.admin.createUser() script and update
-- app_settings.agent_profile_id.

do $$
declare
  bot_id uuid := 'a9e0a000-0000-4000-8000-00000000a9e0';
begin
  -- All string token columns must be '' (not NULL) or GoTrue errors when
  -- scanning users. raw_user_meta_data.full_name feeds handle_new_user.
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data,
    confirmation_token, recovery_token, email_change, email_change_token_new,
    email_change_token_current, phone_change, phone_change_token,
    reauthentication_token, created_at, updated_at
  ) values (
    bot_id, '00000000-0000-0000-0000-000000000000', 'authenticated',
    'authenticated', 'agent@kyronevents.com',
    crypt(gen_random_uuid()::text, gen_salt('bf')),
    now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Kyro","is_agent":true}',
    '', '', '', '', '', '', '', '', now(), now()
  )
  on conflict (id) do nothing;

  -- handle_new_user (on_auth_user_created trigger) just created a profile,
  -- granted the default employee role, and joined the company chat room.
  -- Kyro keeps the profile; the role and auto-membership are removed — admins
  -- opt the bot into rooms explicitly via set_agent_chat_membership.
  insert into public.profiles (id, full_name, preferred_name, email)
  values (bot_id, 'Kyro', 'Kyro', 'agent@kyronevents.com')
  on conflict (id) do update
    set full_name = 'Kyro', preferred_name = 'Kyro', email = 'agent@kyronevents.com';

  delete from public.role_assignments where user_id = bot_id;
  delete from public.chat_members where user_id = bot_id;

  insert into public.app_settings (key, value)
  values ('agent_profile_id', bot_id::text)
  on conflict (key) do update set value = excluded.value;
end $$;

-- app_settings is admin-only, but crew-triggered @kyro mentions need the bot
-- id + membership checks; exposing just these two lookups is safe.
create or replace function public.agent_profile_id()
returns uuid
language sql stable security definer
set search_path to ''
as $$
  select value::uuid from public.app_settings where key = 'agent_profile_id'
$$;

create or replace function public.agent_is_room_member(p_room_id uuid)
returns boolean
language sql stable security definer
set search_path to ''
as $$
  select exists (
    select 1 from public.chat_members
    where room_id = p_room_id
      and user_id = public.agent_profile_id()
      and left_at is null
  )
$$;

-- Admin-only per-room toggle. Soft-leave via left_at, matching the
-- left_at-is-null membership filters used across the app.
create or replace function public.set_agent_chat_membership(p_room_id uuid, p_enabled boolean)
returns void
language plpgsql security definer
set search_path to ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only';
  end if;
  if p_enabled then
    insert into public.chat_members (room_id, user_id, member_role, is_essential)
    values (p_room_id, public.agent_profile_id(), 'member', false)
    on conflict (room_id, user_id) do update set left_at = null;
  else
    update public.chat_members set left_at = now()
    where room_id = p_room_id and user_id = public.agent_profile_id();
  end if;
end $$;

-- Post a message AS Kyro. Caller must be an active member of the room (crew
-- can trigger replies in rooms an admin added Kyro to); Kyro must be a member;
-- archived rooms refuse. Body is capped at the app's 4000-char message limit.
-- Known Phase-1 limitation: any active member of a room could call this
-- directly and put words in Kyro's mouth *in that room only*; Phase 2 can move
-- posting behind a verified server secret if that ever matters.
create or replace function public.post_agent_message(p_room_id uuid, p_body text)
returns uuid
language plpgsql security definer
set search_path to ''
as $$
declare
  v_id uuid;
begin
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
  return v_id;  -- broadcast_chat_message trigger delivers it via realtime
end $$;

revoke execute on function public.agent_profile_id() from public, anon;
revoke execute on function public.agent_is_room_member(uuid) from public, anon;
revoke execute on function public.set_agent_chat_membership(uuid, boolean) from public, anon;
revoke execute on function public.post_agent_message(uuid, text) from public, anon;
grant execute on function public.agent_profile_id() to authenticated;
grant execute on function public.agent_is_room_member(uuid) to authenticated;
grant execute on function public.set_agent_chat_membership(uuid, boolean) to authenticated;
grant execute on function public.post_agent_message(uuid, text) to authenticated;

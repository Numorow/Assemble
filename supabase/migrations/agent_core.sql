-- Applied to production 2026-07-03 (migration: agent_core).
-- Kyro agent (Phase 8), part 1 of 2: conversation persistence for the admin
-- panel, a private bucket for uploaded RFQs/quotes, and the feature toggles.
-- Part 2 (agent_bot_identity) creates the bot user + chat RPCs.

-- 1. Panel conversations. content stores the verbatim Anthropic content-block
--    array (text/thinking/tool_use/tool_result) so a conversation can be
--    replayed to the API exactly; owner-admin only.
create table public.agent_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.agent_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.agent_conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content jsonb not null,
  created_at timestamptz not null default now()
);

create index agent_conversations_owner_idx
  on public.agent_conversations (user_id, updated_at desc);
create index agent_messages_conversation_idx
  on public.agent_messages (conversation_id, created_at);

alter table public.agent_conversations enable row level security;
alter table public.agent_messages enable row level security;

create policy "agent_conversations_owner"
on public.agent_conversations
for all
to authenticated
using ( user_id = (select auth.uid()) and (select public.is_admin()) )
with check ( user_id = (select auth.uid()) and (select public.is_admin()) );

create policy "agent_messages_owner"
on public.agent_messages
for all
to authenticated
using (
  (select public.is_admin())
  and exists (
    select 1 from public.agent_conversations c
    where c.id = conversation_id and c.user_id = (select auth.uid())
  )
)
with check (
  (select public.is_admin())
  and exists (
    select 1 from public.agent_conversations c
    where c.id = conversation_id and c.user_id = (select auth.uid())
  )
);

-- 2. Private bucket for panel uploads (PDF/image/eml/txt RFQs & quotes).
--    Path convention: {auth.uid()}/{conversation_id}/{uuid}-{filename}.
insert into storage.buckets (id, name, public)
values ('agent-attachments', 'agent-attachments', false)
on conflict (id) do nothing;

create policy "agent_attachments_admin_own"
on storage.objects
for all
to authenticated
using (
  bucket_id = 'agent-attachments'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select public.is_admin())
)
with check (
  bucket_id = 'agent-attachments'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select public.is_admin())
);

-- 3. Feature toggles (app_settings is admin-only key/value).
insert into public.app_settings (key, value) values
  ('agent_enabled', 'true'),
  ('agent_character_enabled', 'true'),
  ('agent_email_admins_enabled', 'false')
on conflict (key) do nothing;

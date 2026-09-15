-- Hitlists (part 2 of 2): shared site task lists with checkboxes, photos with
-- markup, live updates and completion notifications. Requires
-- hitlists_notification_types.sql to have been applied first.
--
-- Access model (mirrored by lib/constants/hitlists.ts):
--   * see a list:    staff (super_admin / admin / scheduler / read_only_manager),
--                    the list's supervisor or creator, the event's site lead or
--                    project manager, and anyone rostered on the event or in
--                    its site chat (is_event_member). A list with no event is
--                    visible to every crew member.
--   * write tasks:   anyone who can see the list, while the list is open.
--   * manage a list: super_admin / admin / scheduler, the list's supervisor or
--                    creator, or the event's site lead / project manager.
--   * create a list: super_admin / admin / scheduler / site_lead, for an event
--                    they can see (or no event).
--
-- Crew sessions cannot insert into notifications (notifications_insert_admin),
-- so completion and assignment notifications are written by a SECURITY
-- DEFINER trigger on hitlist_tasks. on_notification_push then delivers web
-- push exactly as it does for shift notifications. Live updates use the same
-- realtime.broadcast_changes pattern as chat, on the private topic
-- "hitlist:{hitlist_id}".

-- ============================== tables ==============================

create table public.hitlists (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  description text,
  supervisor_id uuid references public.profiles (id) on delete set null,
  status text not null default 'open' check (status in ('open', 'closed')),
  closed_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index hitlists_event_id_idx on public.hitlists (event_id);
create index hitlists_supervisor_id_idx on public.hitlists (supervisor_id);

create table public.hitlist_tasks (
  id uuid primary key default gen_random_uuid(),
  hitlist_id uuid not null references public.hitlists (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 300),
  notes text,
  is_priority boolean not null default false,
  assigned_employee_id uuid references public.employees (id) on delete set null,
  position integer not null default 0,
  completed_at timestamptz,
  completed_by uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index hitlist_tasks_list_idx on public.hitlist_tasks (hitlist_id, completed_at, position);
create index hitlist_tasks_assignee_idx on public.hitlist_tasks (assigned_employee_id);

-- storage_path is the image shown in the app (the flattened, marked-up JPEG);
-- original_path is the untouched photo and annotations holds the strokes, so
-- markup can be re-edited later. Both paths live under
-- hitlist-photos/{hitlist_id}/{task_id}/ (enforced by trigger below).
create table public.hitlist_task_photos (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.hitlist_tasks (id) on delete cascade,
  hitlist_id uuid not null references public.hitlists (id) on delete cascade,
  storage_path text not null,
  original_path text,
  annotations jsonb,
  caption text,
  width integer,
  height integer,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index hitlist_task_photos_task_idx on public.hitlist_task_photos (task_id);
create index hitlist_task_photos_list_idx on public.hitlist_task_photos (hitlist_id);

create trigger set_updated_at before update on public.hitlists
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.hitlist_tasks
  for each row execute function public.set_updated_at();

-- List create / close / delete shows in the audit log. Tasks are deliberately
-- not audited (too chatty); each task carries created_by and completed_by.
create trigger audit_changes after insert or update or delete on public.hitlists
  for each row execute function public.audit_entity_changes();

-- ============================== access helpers ==============================

-- Safe cast used by the storage and realtime policies (a non-uuid folder or
-- topic segment yields null rather than an error).
create or replace function public.try_uuid(p text)
returns uuid
language plpgsql immutable
set search_path = ''
as $$
begin
  return p::uuid;
exception when others then
  return null;
end;
$$;

create or replace function public.can_access_hitlist(p_hitlist_id uuid)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v public.hitlists;
begin
  if auth.uid() is null or p_hitlist_id is null then return false; end if;
  select * into v from public.hitlists where id = p_hitlist_id;
  if not found then return false; end if;
  if public.has_role(array['super_admin', 'admin', 'scheduler', 'read_only_manager']::public.user_role[]) then
    return true;
  end if;
  if v.supervisor_id = auth.uid() or v.created_by = auth.uid() then
    return true;
  end if;
  if v.event_id is null then
    return public.current_employee_id() is not null;
  end if;
  -- is_event_member covers the site lead / PM, crew on any shift of the event
  -- and members of the event's site chat.
  return public.is_event_member(v.event_id);
end;
$$;

create or replace function public.can_write_hitlist(p_hitlist_id uuid)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
begin
  return public.can_access_hitlist(p_hitlist_id)
    and exists (select 1 from public.hitlists where id = p_hitlist_id and status = 'open');
end;
$$;

create or replace function public.can_manage_hitlist(p_hitlist_id uuid)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v public.hitlists;
begin
  if auth.uid() is null or p_hitlist_id is null then return false; end if;
  select * into v from public.hitlists where id = p_hitlist_id;
  if not found then return false; end if;
  if public.has_role(array['super_admin', 'admin', 'scheduler']::public.user_role[]) then
    return true;
  end if;
  if v.supervisor_id = auth.uid() or v.created_by = auth.uid() then
    return true;
  end if;
  return v.event_id is not null and public.is_site_lead_of(v.event_id);
end;
$$;

revoke execute on function public.try_uuid(text) from public, anon;
revoke execute on function public.can_access_hitlist(uuid) from public, anon;
revoke execute on function public.can_write_hitlist(uuid) from public, anon;
revoke execute on function public.can_manage_hitlist(uuid) from public, anon;
grant execute on function public.try_uuid(text) to authenticated;
grant execute on function public.can_access_hitlist(uuid) to authenticated;
grant execute on function public.can_write_hitlist(uuid) to authenticated;
grant execute on function public.can_manage_hitlist(uuid) to authenticated;

-- ============================== row triggers ==============================

-- Server-side bookkeeping: creator, position, completion stamps. Clients can
-- never set created_by or completed_by themselves.
create or replace function public.hitlist_task_before_write()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    if new.position is null or new.position <= 0 then
      select coalesce(max(t.position), 0) + 1 into new.position
      from public.hitlist_tasks t
      where t.hitlist_id = new.hitlist_id;
    end if;
    if new.completed_at is not null then
      new.completed_at := now();
      new.completed_by := auth.uid();
    else
      new.completed_by := null;
    end if;
    return new;
  end if;

  -- UPDATE
  if new.hitlist_id <> old.hitlist_id then
    raise exception 'Tasks cannot move between lists' using errcode = '42501';
  end if;
  new.created_by := old.created_by;
  if new.completed_at is not null and old.completed_at is null then
    new.completed_at := now();
    new.completed_by := auth.uid();
  elsif new.completed_at is null and old.completed_at is not null then
    new.completed_by := null;
  else
    new.completed_at := old.completed_at;
    new.completed_by := old.completed_by;
  end if;
  return new;
end;
$$;

-- Photos: hitlist_id always comes from the task, and both object paths must
-- sit under {hitlist_id}/{task_id}/ so the storage policies line up.
create or replace function public.hitlist_task_photo_before_write()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_list uuid;
  v_prefix text;
begin
  if tg_op = 'UPDATE' then
    new.task_id := old.task_id;
    new.created_by := old.created_by;
  else
    new.created_by := auth.uid();
  end if;

  select t.hitlist_id into v_list from public.hitlist_tasks t where t.id = new.task_id;
  if v_list is null then
    raise exception 'Task not found' using errcode = 'P0002';
  end if;
  new.hitlist_id := v_list;

  v_prefix := v_list::text || '/' || new.task_id::text || '/';
  if position(v_prefix in new.storage_path) <> 1
     or (new.original_path is not null and position(v_prefix in new.original_path) <> 1) then
    raise exception 'Photo path does not belong to this task' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Completion: notify the list's supervisor, the event's site lead and project
-- manager, and every super_admin / admin -- never the person who ticked it.
-- A tick / untick / tick inside two minutes sends one notification, not two.
-- Assignment: notify the assignee.
create or replace function public.handle_hitlist_task_change()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_list public.hitlists;
  v_event public.events;
  v_actor text;
  v_context text;
  v_open integer;
  v_recipient uuid;
  v_assignee uuid;
  v_data jsonb;
begin
  select * into v_list from public.hitlists where id = new.hitlist_id;
  if not found then return new; end if;
  if v_list.event_id is not null then
    select * into v_event from public.events where id = v_list.event_id;
  end if;
  v_context := coalesce(v_event.name, v_list.name);

  select coalesce(nullif(btrim(p.preferred_name), ''), nullif(btrim(p.full_name), ''))
    into v_actor
  from public.profiles p
  where p.id = auth.uid();
  v_actor := coalesce(v_actor, 'A crew member');

  v_data := jsonb_build_object(
    'hitlist_id', v_list.id,
    'task_id', new.id,
    'event_id', v_list.event_id,
    'url', '/hitlists/' || v_list.id::text
  );

  -- 1. Completion
  if tg_op = 'UPDATE'
     and new.completed_at is not null
     and old.completed_at is null
     and not exists (
       select 1 from public.notifications n
       where n.type = 'task_completed'
         and n.data ->> 'task_id' = new.id::text
         and n.created_at > now() - interval '2 minutes'
     )
  then
    select count(*) into v_open
    from public.hitlist_tasks t
    where t.hitlist_id = new.hitlist_id and t.completed_at is null;

    for v_recipient in
      select rid from (
        select v_list.supervisor_id as rid
        union select v_event.site_lead_id
        union select v_event.project_manager_id
        union select ra.user_id
          from public.role_assignments ra
          where ra.role = any(array['super_admin', 'admin']::public.user_role[])
      ) r
      where rid is not null and rid is distinct from auth.uid()
    loop
      insert into public.notifications (recipient_id, type, title, body, priority, data)
      values (
        v_recipient,
        'task_completed',
        v_actor || ' completed: ' || new.title,
        v_context || case when v_open = 0 then ' · All tasks done'
                          else ' · ' || v_open::text || ' left' end,
        'normal',
        v_data
      );
    end loop;
  end if;

  -- 2. Assignment
  if new.assigned_employee_id is not null
     and (tg_op = 'INSERT' or new.assigned_employee_id is distinct from old.assigned_employee_id)
  then
    select e.profile_id into v_assignee
    from public.employees e
    where e.id = new.assigned_employee_id;
    if v_assignee is not null and v_assignee is distinct from auth.uid() then
      insert into public.notifications (recipient_id, type, title, body, priority, data)
      values (
        v_assignee,
        'task_assigned',
        'Task for you: ' || new.title,
        v_context || ' · from ' || v_actor,
        'normal',
        v_data
      );
    end if;
  end if;

  return new;
end;
$$;

-- Live updates on the private topic "hitlist:{hitlist_id}" (same mechanism as
-- chat rooms). Event name is the operation: INSERT | UPDATE | DELETE.
create or replace function public.broadcast_hitlist_change()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  perform realtime.broadcast_changes(
    'hitlist:' || coalesce(new.hitlist_id, old.hitlist_id)::text, -- topic_name
    tg_op,                                                          -- event_name
    tg_op,                                                          -- operation
    tg_table_name,                                                  -- table_name
    tg_table_schema,                                                -- table_schema
    new,                                                            -- new record
    old,                                                            -- old record
    'ROW'                                                           -- level
  );
  return null;
end;
$$;

revoke execute on function public.hitlist_task_before_write() from public, anon, authenticated;
revoke execute on function public.hitlist_task_photo_before_write() from public, anon, authenticated;
revoke execute on function public.handle_hitlist_task_change() from public, anon, authenticated;
revoke execute on function public.broadcast_hitlist_change() from public, anon, authenticated;

create trigger hitlist_task_before_write before insert or update on public.hitlist_tasks
  for each row execute function public.hitlist_task_before_write();
create trigger on_hitlist_task_change after insert or update on public.hitlist_tasks
  for each row execute function public.handle_hitlist_task_change();
create trigger on_hitlist_task_broadcast after insert or update or delete on public.hitlist_tasks
  for each row execute function public.broadcast_hitlist_change();

create trigger hitlist_task_photo_before_write before insert or update on public.hitlist_task_photos
  for each row execute function public.hitlist_task_photo_before_write();
create trigger on_hitlist_task_photo_broadcast after insert or update or delete on public.hitlist_task_photos
  for each row execute function public.broadcast_hitlist_change();

-- ============================== RLS ==============================

alter table public.hitlists enable row level security;
alter table public.hitlist_tasks enable row level security;
alter table public.hitlist_task_photos enable row level security;

create policy "hitlists_select"
  on public.hitlists for select to authenticated
  using ((select public.can_access_hitlist(id)));

-- The events subquery runs under the caller's own events RLS, so a site lead
-- can only attach a list to an event they can see.
create policy "hitlists_insert"
  on public.hitlists for insert to authenticated
  with check (
    (select public.has_role(array['super_admin', 'admin', 'scheduler', 'site_lead']::public.user_role[]))
    and created_by = (select auth.uid())
    and (event_id is null or exists (select 1 from public.events e where e.id = event_id))
  );

create policy "hitlists_update"
  on public.hitlists for update to authenticated
  using ((select public.can_manage_hitlist(id)))
  with check ((select public.can_manage_hitlist(id)));

create policy "hitlists_delete"
  on public.hitlists for delete to authenticated
  using ((select public.is_admin()));

create policy "hitlist_tasks_select"
  on public.hitlist_tasks for select to authenticated
  using ((select public.can_access_hitlist(hitlist_id)));

create policy "hitlist_tasks_insert"
  on public.hitlist_tasks for insert to authenticated
  with check ((select public.can_write_hitlist(hitlist_id)));

create policy "hitlist_tasks_update"
  on public.hitlist_tasks for update to authenticated
  using ((select public.can_write_hitlist(hitlist_id)))
  with check ((select public.can_write_hitlist(hitlist_id)));

create policy "hitlist_tasks_delete"
  on public.hitlist_tasks for delete to authenticated
  using (
    created_by = (select auth.uid())
    or (select public.can_manage_hitlist(hitlist_id))
  );

create policy "hitlist_task_photos_select"
  on public.hitlist_task_photos for select to authenticated
  using ((select public.can_access_hitlist(hitlist_id)));

create policy "hitlist_task_photos_insert"
  on public.hitlist_task_photos for insert to authenticated
  with check ((select public.can_write_hitlist(hitlist_id)));

create policy "hitlist_task_photos_update"
  on public.hitlist_task_photos for update to authenticated
  using (
    created_by = (select auth.uid())
    or (select public.can_manage_hitlist(hitlist_id))
  )
  with check (
    created_by = (select auth.uid())
    or (select public.can_manage_hitlist(hitlist_id))
  );

create policy "hitlist_task_photos_delete"
  on public.hitlist_task_photos for delete to authenticated
  using (
    created_by = (select auth.uid())
    or (select public.can_manage_hitlist(hitlist_id))
  );

-- ============================== storage ==============================

-- Private bucket; object path {hitlist_id}/{task_id}/{uuid}.jpg. Photos are
-- compressed on the phone before upload (lib/images/compress.ts), so 6 MB is
-- generous.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hitlist-photos', 'hitlist-photos', false, 6291456, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "hitlist_photos_select"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'hitlist-photos'
    and (select public.can_access_hitlist(public.try_uuid((storage.foldername(name))[1])))
  );

create policy "hitlist_photos_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'hitlist-photos'
    and (select public.can_write_hitlist(public.try_uuid((storage.foldername(name))[1])))
  );

create policy "hitlist_photos_update"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'hitlist-photos'
    and (
      owner = (select auth.uid())
      or (select public.can_manage_hitlist(public.try_uuid((storage.foldername(name))[1])))
    )
  )
  with check (
    bucket_id = 'hitlist-photos'
    and (
      owner = (select auth.uid())
      or (select public.can_manage_hitlist(public.try_uuid((storage.foldername(name))[1])))
    )
  );

create policy "hitlist_photos_delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'hitlist-photos'
    and (
      owner = (select auth.uid())
      or (select public.can_manage_hitlist(public.try_uuid((storage.foldername(name))[1])))
    )
  );

-- ============================== realtime ==============================

-- Receiving broadcasts on "hitlist:{id}" needs list access. Nothing sends
-- from the client; the triggers above broadcast as the database owner.
drop policy if exists "hitlist_members_can_receive_broadcasts" on realtime.messages;
create policy "hitlist_members_can_receive_broadcasts"
  on realtime.messages for select to authenticated
  using (
    extension = 'broadcast'
    and realtime.topic() like 'hitlist:%'
    and public.can_access_hitlist(public.try_uuid(split_part(realtime.topic(), ':', 2)))
  );

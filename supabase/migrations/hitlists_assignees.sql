-- Assignee picker for hitlists. Crew sessions can only see their own
-- employees / shifts rows under RLS, so a plain query cannot list who else
-- is on the job. This definer RPC returns the crew for a list the caller can
-- access: for an event list, everyone in the event's site chat plus anyone
-- rostered on one of its shifts; for a general list, all active crew.

create or replace function public.list_hitlist_assignees(p_hitlist_id uuid)
returns table (
  employee_id uuid,
  profile_id uuid,
  full_name text,
  preferred_name text,
  avatar_url text
)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_event uuid;
begin
  if not public.can_access_hitlist(p_hitlist_id) then
    return;
  end if;
  select h.event_id into v_event from public.hitlists h where h.id = p_hitlist_id;

  if v_event is null then
    return query
      select e.id, p.id, p.full_name, p.preferred_name, p.avatar_url
      from public.employees e
      join public.profiles p on p.id = e.profile_id
      where e.status in ('active', 'onboarding')
      order by coalesce(p.full_name, '');
  else
    return query
      select distinct on (e.id) e.id, p.id, p.full_name, p.preferred_name, p.avatar_url
      from public.employees e
      join public.profiles p on p.id = e.profile_id
      where e.status in ('active', 'onboarding')
        and (
          exists (
            select 1 from public.shifts s
            where s.event_id = v_event and s.assigned_employee_id = e.id
          )
          or exists (
            select 1
            from public.chat_rooms cr
            join public.chat_members cm on cm.room_id = cr.id
            where cr.event_id = v_event and cm.user_id = e.profile_id and cm.left_at is null
          )
        )
      order by e.id, coalesce(p.full_name, '');
  end if;
end;
$$;

revoke execute on function public.list_hitlist_assignees(uuid) from public, anon;
grant execute on function public.list_hitlist_assignees(uuid) to authenticated;

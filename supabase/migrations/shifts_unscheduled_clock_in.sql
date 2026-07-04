-- Unscheduled clock-in: crew can clock in without a rostered shift.
--
-- A shift row is still the unit the whole pipeline hangs off (clock entries,
-- timesheets, schedule board), so an ad-hoc clock-in creates a real shift
-- flagged is_unscheduled, optionally attributed to an event. event_id becomes
-- nullable for "general work" clock-ins.

alter table public.shifts alter column event_id drop not null;

alter table public.shifts
  add column is_unscheduled boolean not null default false;

comment on column public.shifts.is_unscheduled is
  'True when the shift was not rostered in advance: created by an ad-hoc crew clock-in or a manual timesheet entry.';

-- Events a crew member may attribute an unscheduled clock-in to.
-- SECURITY DEFINER because events RLS hides non-member events from crew.
create or replace function public.list_clockable_events()
returns table (id uuid, name text)
language sql
stable
security definer
set search_path to ''
as $$
  select e.id, e.name
  from public.events e
  where e.status in ('published', 'live')
  order by e.name;
$$;

-- Ad-hoc clock-in with no rostered shift. Creates the unscheduled shift
-- (published so listMyShifts surfaces it; end_at is an 8h placeholder that
-- clock_action snaps to the real clock-out) plus the open clock entry.
create or replace function public.clock_in_unscheduled(
  p_event_id uuid default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_device jsonb default null
)
returns public.shifts
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_emp uuid;
  v_now timestamptz := now();
  v_shift public.shifts;
begin
  v_emp := public.current_employee_id();
  if v_emp is null then
    raise exception 'Not a crew member' using errcode = '42501';
  end if;

  -- One active clock at a time, across scheduled and unscheduled shifts.
  if exists (
    select 1 from public.shifts s
    where s.assigned_employee_id = v_emp
      and s.clock_status in ('clocked_in', 'on_break')
  ) then
    raise exception 'You are already clocked in on another shift' using errcode = 'P0001';
  end if;

  if p_event_id is not null and not exists (
    select 1 from public.events e
    where e.id = p_event_id and e.status <> 'archived'
  ) then
    raise exception 'Event not found' using errcode = 'P0002';
  end if;

  insert into public.shifts (
    event_id, assigned_employee_id, start_at, end_at,
    confirm_status, clock_status, published_at, is_unscheduled, created_by
  ) values (
    p_event_id, v_emp, v_now, v_now + interval '8 hours',
    'accepted', 'clocked_in', v_now, true, auth.uid()
  )
  returning * into v_shift;

  insert into public.clock_entries (
    shift_id, employee_id, event_id,
    clock_in_at, clock_in_lat, clock_in_lng, device_info
  ) values (
    v_shift.id, v_emp, p_event_id,
    v_now, p_lat, p_lng, p_device
  );

  return v_shift;
end;
$$;

-- clock_action: identical to the previous definition except the final shift
-- update, which now snaps end_at to the real clock-out time for unscheduled
-- shifts (their end_at was a placeholder set at clock-in).
create or replace function public.clock_action(
  p_shift_id uuid,
  p_action text,
  p_lat double precision default null,
  p_lng double precision default null,
  p_note text default null,
  p_device jsonb default null
)
returns public.clock_entries
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_emp uuid;
  v_shift public.shifts;
  v_entry public.clock_entries;
  v_now timestamptz := now();
  v_new_clock public.clock_status;
begin
  v_emp := public.current_employee_id();
  if v_emp is null then
    raise exception 'Not a crew member' using errcode = '42501';
  end if;

  select * into v_shift from public.shifts where id = p_shift_id for update;
  if not found then raise exception 'Shift not found' using errcode = 'P0002'; end if;
  if v_shift.assigned_employee_id is distinct from v_emp then
    raise exception 'This is not your shift' using errcode = '42501';
  end if;
  if v_shift.confirm_status = 'cancelled' then
    raise exception 'This shift was cancelled' using errcode = '42501';
  end if;

  select * into v_entry from public.clock_entries where shift_id = p_shift_id;
  if not found then
    insert into public.clock_entries (shift_id, employee_id, event_id)
    values (p_shift_id, v_emp, v_shift.event_id)
    returning * into v_entry;
  end if;

  if p_action = 'clock_in' then
    if v_entry.clock_in_at is not null then
      raise exception 'Already clocked in' using errcode = 'P0001';
    end if;
    update public.clock_entries set
      clock_in_at = v_now, clock_in_lat = p_lat, clock_in_lng = p_lng,
      device_info = coalesce(p_device, device_info)
    where id = v_entry.id returning * into v_entry;
    v_new_clock := 'clocked_in';

  elsif p_action = 'start_break' then
    if v_entry.clock_in_at is null or v_entry.clock_out_at is not null then
      raise exception 'Not currently clocked in' using errcode = 'P0001';
    end if;
    if v_entry.break_started_at is not null and v_entry.break_ended_at is null then
      raise exception 'Already on break' using errcode = 'P0001';
    end if;
    update public.clock_entries set break_started_at = v_now, break_ended_at = null
    where id = v_entry.id returning * into v_entry;
    v_new_clock := 'on_break';

  elsif p_action = 'end_break' then
    if v_entry.break_started_at is null or v_entry.break_ended_at is not null then
      raise exception 'Not on break' using errcode = 'P0001';
    end if;
    update public.clock_entries set
      break_ended_at = v_now,
      break_minutes = coalesce(v_entry.break_minutes, 0)
        + greatest(0, round(extract(epoch from (v_now - v_entry.break_started_at)) / 60)::int)
    where id = v_entry.id returning * into v_entry;
    v_new_clock := 'clocked_in';

  elsif p_action = 'clock_out' then
    if v_entry.clock_in_at is null then
      raise exception 'Not currently clocked in' using errcode = 'P0001';
    end if;
    if v_entry.clock_out_at is not null then
      raise exception 'Already clocked out' using errcode = 'P0001';
    end if;
    -- auto-close an open break
    if v_entry.break_started_at is not null and v_entry.break_ended_at is null then
      update public.clock_entries set
        break_ended_at = v_now,
        break_minutes = coalesce(v_entry.break_minutes, 0)
          + greatest(0, round(extract(epoch from (v_now - v_entry.break_started_at)) / 60)::int)
      where id = v_entry.id returning * into v_entry;
    end if;
    update public.clock_entries set
      clock_out_at = v_now, clock_out_lat = p_lat, clock_out_lng = p_lng,
      note = coalesce(p_note, note)
    where id = v_entry.id returning * into v_entry;
    v_new_clock := 'clocked_out';

  else
    raise exception 'Unknown clock action: %', p_action using errcode = '22023';
  end if;

  update public.shifts set
    clock_status = v_new_clock,
    end_at = case
      when v_shift.is_unscheduled and p_action = 'clock_out'
        then greatest(v_now, v_shift.start_at + interval '1 minute')
      else end_at
    end
  where id = p_shift_id;
  return v_entry;
end;
$$;

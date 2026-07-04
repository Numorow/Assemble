-- Post-review hardening for the unscheduled-clock-in + manual-timesheet work.
--
-- 1. amend_timesheet: amending the hours of an already-approved timesheet must
--    NOT leave it 'payroll_approved' — otherwise a non-approver (scheduler)
--    could rewrite approved pay under a green approval. Any amend now resets a
--    non-terminal sheet to 'generated' so it must be re-approved. Terminal
--    exported/locked sheets are only reachable by is_admin() (guarded above)
--    and keep their status.
-- 2. clock_in_unscheduled: only allow attributing an ad-hoc clock-in to an
--    event the picker actually offers (published/live), not any non-archived
--    event.
-- 3. Enforce "one active clock per employee" at the DB level so a double-tap /
--    two-device race can't open two concurrent unscheduled shifts.

create or replace function public.amend_timesheet(
  p_timesheet_id uuid,
  p_clock_in timestamptz,
  p_clock_out timestamptz,
  p_break_minutes int,
  p_reason text
)
returns public.timesheets
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_ts public.timesheets;
  v_shift public.shifts;
  v_entry_id uuid;
  v_worked int;
  v_period public.pay_periods;
begin
  if not public.has_role(array['super_admin','admin','payroll','scheduler']::public.user_role[]) then
    raise exception 'Not authorised to amend timesheets' using errcode = '42501';
  end if;
  if p_reason is null or btrim(p_reason) = '' then
    raise exception 'A reason is required' using errcode = '22023';
  end if;
  if p_clock_in is null or p_clock_out is null or p_clock_out <= p_clock_in then
    raise exception 'Clock-out must be after clock-in' using errcode = '22023';
  end if;
  if coalesce(p_break_minutes, 0) < 0 then
    raise exception 'Break minutes cannot be negative' using errcode = '22023';
  end if;

  select * into v_ts from public.timesheets where id = p_timesheet_id for update;
  if not found then
    raise exception 'Timesheet not found' using errcode = 'P0002';
  end if;
  if v_ts.status in ('exported','locked') and not public.is_admin() then
    raise exception 'Timesheet is locked — only an admin can change it' using errcode = '42501';
  end if;

  select * into v_shift from public.shifts where id = v_ts.shift_id;

  if v_ts.clock_entry_id is not null then
    update public.clock_entries set
      clock_in_at = p_clock_in,
      clock_out_at = p_clock_out,
      break_minutes = coalesce(p_break_minutes, 0),
      break_started_at = null,
      break_ended_at = null,
      edited_by = auth.uid(),
      edit_reason = btrim(p_reason)
    where id = v_ts.clock_entry_id;
    v_entry_id := v_ts.clock_entry_id;
  else
    insert into public.clock_entries (
      shift_id, employee_id, event_id,
      clock_in_at, clock_out_at, break_minutes, edited_by, edit_reason
    ) values (
      v_ts.shift_id, v_ts.employee_id, v_ts.event_id,
      p_clock_in, p_clock_out, coalesce(p_break_minutes, 0), auth.uid(), btrim(p_reason)
    )
    returning id into v_entry_id;
  end if;

  if v_shift.is_unscheduled then
    update public.shifts
      set start_at = p_clock_in, end_at = p_clock_out, clock_status = 'clocked_out'
      where id = v_shift.id;
  else
    update public.shifts set clock_status = 'clocked_out' where id = v_shift.id;
  end if;

  v_worked := greatest(0,
    (extract(epoch from (p_clock_out - p_clock_in)) / 60)::int
    - coalesce(p_break_minutes, 0));
  v_period := public.get_or_create_pay_period(
    ((case when v_shift.is_unscheduled then p_clock_in else v_shift.start_at end)
      at time zone 'Australia/Perth')::date);

  update public.timesheets set
    clock_entry_id = v_entry_id,
    pay_period_id = v_period.id,
    worked_minutes = v_worked,
    break_minutes = coalesce(p_break_minutes, 0),
    ordinary_minutes = v_worked,
    -- changing the hours invalidates any approval: back to 'generated' so it
    -- must be re-confirmed/re-approved. exported/locked are admin-only above.
    status = case when status in ('exported','locked') then status else 'generated' end,
    edit_reason = btrim(p_reason)
  where id = p_timesheet_id
  returning * into v_ts;

  return v_ts;
end;
$$;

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

  if exists (
    select 1 from public.shifts s
    where s.assigned_employee_id = v_emp
      and s.clock_status in ('clocked_in', 'on_break')
  ) then
    raise exception 'You are already clocked in on another shift' using errcode = 'P0001';
  end if;

  -- Only events the picker offers (published/live) may be attributed.
  if p_event_id is not null and not exists (
    select 1 from public.events e
    where e.id = p_event_id and e.status in ('published', 'live')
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

-- One active clock per employee: makes the exists() guard above race-proof.
create unique index if not exists shifts_one_active_clock_per_employee
  on public.shifts (assigned_employee_id)
  where assigned_employee_id is not null
    and clock_status in ('clocked_in', 'on_break');

-- Manual timesheet entry + amendment for timesheet editors
-- (super_admin, admin, payroll, scheduler).
--
-- Schedulers deliberately do NOT get INSERT/UPDATE RLS on timesheets — that
-- would let them approve/export via direct API. All their writes go through
-- the two SECURITY DEFINER RPCs below, which restrict what can change.
-- Approval / export / lock remains super_admin + admin + payroll.

-- Schedulers can now read timesheets (needed for /admin/timesheets).
create policy timesheets_select_scheduler on public.timesheets
  for select to authenticated
  using (public.has_role(array['scheduler']::public.user_role[]));

-- Amend the actual times of any employee's timesheet.
-- handle_clock_out() does NOT re-fire once clock_out_at is set, so this
-- recomputes worked minutes and updates the timesheet row itself.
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

  -- Unscheduled shifts mirror reality; scheduled shifts keep rostered times.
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
    status = case when status in ('payroll_approved','exported','locked')
                  then status else 'generated' end,
    edit_reason = btrim(p_reason)
  where id = p_timesheet_id
  returning * into v_ts;

  return v_ts;
end;
$$;

-- Manually record a timesheet for any employee: creates an unscheduled shift
-- plus a complete clock entry; handle_clock_out()'s INSERT path then creates
-- the timesheet row atomically in the same transaction.
create or replace function public.create_manual_timesheet(
  p_employee_id uuid,
  p_clock_in timestamptz,
  p_clock_out timestamptz,
  p_break_minutes int,
  p_reason text,
  p_event_id uuid default null
)
returns public.timesheets
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_class uuid;
  v_shift_id uuid;
  v_ts public.timesheets;
begin
  if not public.has_role(array['super_admin','admin','payroll','scheduler']::public.user_role[]) then
    raise exception 'Not authorised to create timesheets' using errcode = '42501';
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

  select classification_id into v_class
  from public.employees where id = p_employee_id;
  if not found then
    raise exception 'Employee not found' using errcode = 'P0002';
  end if;

  if p_event_id is not null and not exists (
    select 1 from public.events e where e.id = p_event_id
  ) then
    raise exception 'Event not found' using errcode = 'P0002';
  end if;

  insert into public.shifts (
    event_id, assigned_employee_id, classification_id,
    start_at, end_at, break_minutes,
    confirm_status, clock_status, published_at, is_unscheduled, created_by
  ) values (
    p_event_id, p_employee_id, v_class,
    p_clock_in, p_clock_out, coalesce(p_break_minutes, 0),
    'accepted', 'clocked_out', now(), true, auth.uid()
  )
  returning id into v_shift_id;

  -- Complete entry: handle_clock_out fires on this INSERT and creates the
  -- timesheet (worked minutes, pay period, status 'generated').
  insert into public.clock_entries (
    shift_id, employee_id, event_id,
    clock_in_at, clock_out_at, break_minutes, edited_by, edit_reason
  ) values (
    v_shift_id, p_employee_id, p_event_id,
    p_clock_in, p_clock_out, coalesce(p_break_minutes, 0), auth.uid(), btrim(p_reason)
  );

  update public.timesheets set edit_reason = btrim(p_reason)
  where shift_id = v_shift_id
  returning * into v_ts;
  if v_ts.id is null then
    raise exception 'Timesheet was not generated' using errcode = 'P0001';
  end if;

  return v_ts;
end;
$$;

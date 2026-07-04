import { createClient } from "@/lib/supabase/server";
import type { ShiftConfirmStatus, ClockStatus } from "@/lib/constants/shifts";

export type ScheduleShift = {
  id: string;
  event_id: string | null;
  assigned_employee_id: string | null;
  classification_id: string | null;
  start_at: string;
  end_at: string;
  break_minutes: number;
  location: string | null;
  report_to: string | null;
  notes: string | null;
  published_at: string | null;
  confirm_status: ShiftConfirmStatus;
  clock_status: ClockStatus;
  locked: boolean;
  is_unscheduled: boolean;
  event: { id: string; name: string; status: string } | null;
  employee: {
    id: string;
    profile: {
      full_name: string | null;
      preferred_name: string | null;
      avatar_url: string | null;
    } | null;
  } | null;
  classification: { id: string; name: string; color: string | null } | null;
};

const SHIFT_SELECT =
  "id, event_id, assigned_employee_id, classification_id, start_at, end_at, break_minutes, location, report_to, notes, published_at, confirm_status, clock_status, locked, is_unscheduled, " +
  "event:events!shifts_event_id_fkey(id, name, status), " +
  "employee:employees!shifts_assigned_employee_id_fkey(id, profile:profiles(full_name, preferred_name, avatar_url)), " +
  "classification:classifications!shifts_classification_id_fkey(id, name, color)";

export async function listShiftsInRange(
  startISO: string,
  endISO: string,
  opts: { eventId?: string; employeeId?: string; unfilledOnly?: boolean } = {},
): Promise<ScheduleShift[]> {
  const supabase = await createClient();
  let q = supabase
    .from("shifts")
    .select(SHIFT_SELECT)
    .gte("start_at", startISO)
    .lt("start_at", endISO);
  if (opts.eventId) q = q.eq("event_id", opts.eventId);
  if (opts.employeeId) q = q.eq("assigned_employee_id", opts.employeeId);
  if (opts.unfilledOnly) q = q.is("assigned_employee_id", null);
  const { data } = await q.order("start_at");
  return (data ?? []) as unknown as ScheduleShift[];
}

/** Lean shift set for fortnight-hours totals: assigned, non-cancelled only.
 *  Deliberately ignores the board's event filter — the number beside a crew
 *  member's name should reflect their whole load, not one event's slice. */
export async function listAssignedShiftTotalsInRange(
  startISO: string,
  endISO: string,
): Promise<
  {
    assigned_employee_id: string | null;
    start_at: string;
    end_at: string;
    break_minutes: number;
  }[]
> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("shifts")
    .select("assigned_employee_id, start_at, end_at, break_minutes")
    .gte("start_at", startISO)
    .lt("start_at", endISO)
    .not("assigned_employee_id", "is", null)
    .neq("confirm_status", "cancelled");
  return data ?? [];
}

export async function listEventRosterShifts(
  eventId: string,
): Promise<ScheduleShift[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("shifts")
    .select(SHIFT_SELECT)
    .eq("event_id", eventId)
    .order("start_at");
  return (data ?? []) as unknown as ScheduleShift[];
}

export type ScheduleEmployee = {
  id: string;
  status: string;
  onboarding_complete: boolean;
  classification: { id: string; name: string } | null;
  profile: {
    full_name: string | null;
    preferred_name: string | null;
    avatar_url: string | null;
  } | null;
};

export async function listScheduleEmployees(): Promise<ScheduleEmployee[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("employees")
    .select(
      "id, status, onboarding_complete, classification:classifications(id, name), profile:profiles(full_name, preferred_name, avatar_url)",
    )
    .in("status", ["active", "onboarding"]);
  const rows = (data ?? []) as unknown as ScheduleEmployee[];
  return rows.sort((a, b) =>
    (a.profile?.full_name ?? "").localeCompare(b.profile?.full_name ?? ""),
  );
}

export async function listScheduleEvents(): Promise<
  { id: string; name: string; status: string }[]
> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("events")
    .select("id, name, status")
    .neq("status", "archived")
    .order("name");
  return data ?? [];
}

export type AvailabilityRow = {
  id: string;
  employee_id: string;
  kind: string;
  start_at: string;
  end_at: string;
  note: string | null;
};

export async function listAvailabilityInRange(
  startISO: string,
  endISO: string,
): Promise<AvailabilityRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("availability")
    .select("id, employee_id, kind, start_at, end_at, note")
    .lt("start_at", endISO)
    .gt("end_at", startISO);
  return (data ?? []) as AvailabilityRow[];
}

export type PublicHoliday = { holiday_date: string; name: string; region: string | null };

export async function listPublicHolidaysInRange(
  startDate: string,
  endDate: string,
): Promise<PublicHoliday[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("public_holidays")
    .select("holiday_date, name, region")
    .gte("holiday_date", startDate)
    .lte("holiday_date", endDate);
  return (data ?? []) as PublicHoliday[];
}

import { createClient } from "@/lib/supabase/server";
import type { TimesheetStatus } from "@/lib/constants/timesheets";

export type PayPeriod = {
  id: string;
  start_date: string;
  end_date: string;
  label: string | null;
  status: string;
};

export async function listPayPeriods(): Promise<PayPeriod[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("pay_periods")
    .select("id, start_date, end_date, label, status")
    .order("start_date", { ascending: false });
  return (data ?? []) as PayPeriod[];
}

export async function getPayPeriod(id: string): Promise<PayPeriod | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("pay_periods")
    .select("id, start_date, end_date, label, status")
    .eq("id", id)
    .maybeSingle();
  return (data as PayPeriod) ?? null;
}

export type AdminTimesheet = {
  id: string;
  status: TimesheetStatus;
  worked_minutes: number;
  ordinary_minutes: number;
  overtime_minutes: number;
  saturday_minutes: number;
  sunday_minutes: number;
  public_holiday_minutes: number;
  toil_minutes: number;
  break_minutes: number;
  site_lead_confirmed_at: string | null;
  approved_at: string | null;
  exported_at: string | null;
  edit_reason: string | null;
  employee: {
    id: string;
    profile: { full_name: string | null; preferred_name: string | null } | null;
  } | null;
  event: { id: string; name: string } | null;
  shift: {
    start_at: string;
    end_at: string;
    break_minutes: number;
    is_unscheduled: boolean;
  } | null;
  clock_entry: { clock_in_at: string | null; clock_out_at: string | null } | null;
};

const TS_SELECT =
  "id, status, worked_minutes, ordinary_minutes, overtime_minutes, saturday_minutes, sunday_minutes, public_holiday_minutes, toil_minutes, break_minutes, site_lead_confirmed_at, approved_at, exported_at, edit_reason, " +
  "employee:employees!timesheets_employee_id_fkey(id, profile:profiles(full_name, preferred_name)), " +
  "event:events!timesheets_event_id_fkey(id, name), " +
  "shift:shifts!timesheets_shift_id_fkey(start_at, end_at, break_minutes, is_unscheduled), " +
  "clock_entry:clock_entries!timesheets_clock_entry_id_fkey(clock_in_at, clock_out_at)";

export async function listTimesheetsForPeriod(
  periodId: string,
  opts: { employeeId?: string; eventId?: string; status?: TimesheetStatus } = {},
): Promise<AdminTimesheet[]> {
  const supabase = await createClient();
  let q = supabase
    .from("timesheets")
    .select(TS_SELECT)
    .eq("pay_period_id", periodId);
  if (opts.employeeId) q = q.eq("employee_id", opts.employeeId);
  if (opts.eventId) q = q.eq("event_id", opts.eventId);
  if (opts.status) q = q.eq("status", opts.status);
  const { data } = await q.order("created_at", { ascending: true });
  return (data ?? []) as unknown as AdminTimesheet[];
}

/** Clocked-in shifts whose end time has passed but that were never clocked out. */
export type MissingClockOut = {
  shift_id: string;
  clock_in_at: string | null;
  shift: { start_at: string; end_at: string } | null;
  employee: {
    profile: { full_name: string | null; preferred_name: string | null } | null;
  } | null;
  event: { name: string } | null;
};

export async function listMissingClockOuts(): Promise<MissingClockOut[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("clock_entries")
    .select(
      "shift_id, clock_in_at, " +
        "shift:shifts!clock_entries_shift_id_fkey(start_at, end_at), " +
        "employee:employees!clock_entries_employee_id_fkey(profile:profiles(full_name, preferred_name)), " +
        "event:events!clock_entries_event_id_fkey(name)",
    )
    .not("clock_in_at", "is", null)
    .is("clock_out_at", null)
    .order("clock_in_at", { ascending: true });
  const rows = (data ?? []) as unknown as MissingClockOut[];
  const now = Date.now();
  return rows.filter((r) => r.shift && new Date(r.shift.end_at).getTime() < now);
}

export type EventLabour = {
  actualMinutes: number;
  ordinary: number;
  overtime: number;
  saturday: number;
  sunday: number;
  publicHoliday: number;
  timesheetCount: number;
  approvedCount: number;
};

/** Actual logged hours (from timesheets) for an event. */
export async function getEventLabour(eventId: string): Promise<EventLabour> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("timesheets")
    .select(
      "worked_minutes, ordinary_minutes, overtime_minutes, saturday_minutes, sunday_minutes, public_holiday_minutes, status",
    )
    .eq("event_id", eventId);
  const rows = data ?? [];
  const sum = (k: keyof (typeof rows)[number]) =>
    rows.reduce((s, r) => s + ((r[k] as number) ?? 0), 0);
  return {
    actualMinutes: sum("worked_minutes"),
    ordinary: sum("ordinary_minutes"),
    overtime: sum("overtime_minutes"),
    saturday: sum("saturday_minutes"),
    sunday: sum("sunday_minutes"),
    publicHoliday: sum("public_holiday_minutes"),
    timesheetCount: rows.length,
    approvedCount: rows.filter((r) =>
      ["payroll_approved", "exported", "locked"].includes(r.status),
    ).length,
  };
}

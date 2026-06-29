import { createClient } from "@/lib/supabase/server";
import { awstDayKey, awstDateTimeToUtc } from "@/lib/time/awst";
import type { ShiftConfirmStatus, ClockStatus } from "@/lib/constants/shifts";

const HEAD = { count: "exact" as const, head: true };

export type TodayShift = {
  id: string;
  start_at: string;
  end_at: string;
  confirm_status: ShiftConfirmStatus;
  clock_status: ClockStatus;
  event: { name: string } | null;
  employee: {
    profile: { full_name: string | null; preferred_name: string | null } | null;
  } | null;
};

export type DashboardData = {
  counts: {
    todayShifts: number;
    clockedInNow: number;
    pendingResponses: number;
    pendingTimesheets: number;
    unfilledUpcoming: number;
    onboardingGaps: number;
    liveEvents: number;
    activeEvents: number;
  };
  todayShiftsList: TodayShift[];
  missingClockOuts: number;
  onboarding: { id: string; name: string }[];
  payPeriod:
    | { label: string | null; workedMinutes: number; approved: number; total: number }
    | null;
};

export async function getDashboard(): Promise<DashboardData> {
  const supabase = await createClient();
  const nowIso = new Date().toISOString();
  const todayKey = awstDayKey(nowIso);
  const dayStart = awstDateTimeToUtc(todayKey, 0, 0);
  const dayEnd = new Date(new Date(dayStart).getTime() + 24 * 3_600_000).toISOString();

  const [
    todayShifts,
    clockedInNow,
    pendingResponses,
    pendingTimesheets,
    unfilledUpcoming,
    onboardingGaps,
    liveEvents,
    activeEvents,
    todayList,
    missing,
    onboardingRows,
    period,
  ] = await Promise.all([
    supabase.from("shifts").select("*", HEAD).gte("start_at", dayStart).lt("start_at", dayEnd),
    supabase.from("shifts").select("*", HEAD).in("clock_status", ["clocked_in", "on_break"]),
    supabase
      .from("shifts")
      .select("*", HEAD)
      .not("published_at", "is", null)
      .in("confirm_status", ["sent", "viewed", "no_response"])
      .gte("end_at", nowIso),
    supabase
      .from("timesheets")
      .select("*", HEAD)
      .in("status", ["generated", "site_lead_confirmed", "admin_review"]),
    supabase.from("shifts").select("*", HEAD).is("assigned_employee_id", null).gte("start_at", nowIso),
    supabase
      .from("employees")
      .select("*", HEAD)
      .eq("onboarding_complete", false)
      .in("status", ["onboarding", "active"]),
    supabase.from("events").select("*", HEAD).eq("status", "live"),
    supabase.from("events").select("*", HEAD).neq("status", "archived"),
    supabase
      .from("shifts")
      .select(
        "id, start_at, end_at, confirm_status, clock_status, event:events!shifts_event_id_fkey(name), employee:employees!shifts_assigned_employee_id_fkey(profile:profiles(full_name, preferred_name))",
      )
      .gte("start_at", dayStart)
      .lt("start_at", dayEnd)
      .order("start_at"),
    supabase
      .from("clock_entries")
      .select("clock_out_at, shift:shifts!clock_entries_shift_id_fkey(end_at)")
      .not("clock_in_at", "is", null)
      .is("clock_out_at", null),
    supabase
      .from("employees")
      .select("id, profile:profiles(full_name, preferred_name)")
      .eq("onboarding_complete", false)
      .in("status", ["onboarding", "active"])
      .limit(6),
    supabase
      .from("pay_periods")
      .select("id, label")
      .lte("start_date", todayKey)
      .gte("end_date", todayKey)
      .maybeSingle(),
  ]);

  let payPeriod: DashboardData["payPeriod"] = null;
  if (period.data) {
    const { data: ts } = await supabase
      .from("timesheets")
      .select("worked_minutes, status")
      .eq("pay_period_id", period.data.id);
    const rows = ts ?? [];
    payPeriod = {
      label: period.data.label,
      workedMinutes: rows.reduce((s, r) => s + (r.worked_minutes ?? 0), 0),
      approved: rows.filter((r) =>
        ["payroll_approved", "exported", "locked"].includes(r.status),
      ).length,
      total: rows.length,
    };
  }

  type OnboardingRow = {
    id: string;
    profile: { full_name: string | null; preferred_name: string | null } | null;
  };

  return {
    counts: {
      todayShifts: todayShifts.count ?? 0,
      clockedInNow: clockedInNow.count ?? 0,
      pendingResponses: pendingResponses.count ?? 0,
      pendingTimesheets: pendingTimesheets.count ?? 0,
      unfilledUpcoming: unfilledUpcoming.count ?? 0,
      onboardingGaps: onboardingGaps.count ?? 0,
      liveEvents: liveEvents.count ?? 0,
      activeEvents: activeEvents.count ?? 0,
    },
    todayShiftsList: (todayList.data ?? []) as unknown as TodayShift[],
    missingClockOuts: (
      (missing.data ?? []) as unknown as { shift: { end_at: string } | null }[]
    ).filter((r) => r.shift && new Date(r.shift.end_at).getTime() < Date.now()).length,
    onboarding: ((onboardingRows.data ?? []) as unknown as OnboardingRow[]).map((e) => ({
      id: e.id,
      name: e.profile?.preferred_name || e.profile?.full_name || "Crew",
    })),
    payPeriod,
  };
}

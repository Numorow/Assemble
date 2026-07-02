import { createClient } from "@/lib/supabase/server";
import { listRoleRates } from "@/lib/queries/settings";
import { listPublicHolidaysInRange } from "@/lib/queries/schedule";
import { awstDateTimeToUtc } from "@/lib/time/awst";
import { shiftMoney, moneyFromBuckets } from "@/lib/payroll/rates";

export type RoleBreakdown = {
  classificationId: string;
  roleName: string;
  minutes: number;
  cost: number;
  revenue: number;
  margin: number;
  hasIncompleteRates: boolean;
};

export type InsightsSummary = {
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  /** Revenue from shifts that already have a timesheet (actually worked). */
  realizedRevenue: number;
  /** Revenue from shifts that haven't been worked/timesheeted yet — a forecast. */
  scheduledRevenue: number;
  byRole: RoleBreakdown[];
  shiftsMissingRates: number;
};

type ShiftForInsights = {
  start_at: string;
  end_at: string;
  break_minutes: number;
  classification_id: string | null;
  confirm_status: string;
  classification: { id: string; name: string } | null;
  timesheet: {
    ordinary_minutes: number;
    saturday_minutes: number;
    sunday_minutes: number;
    public_holiday_minutes: number;
  } | null;
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function nextMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(Date.UTC(y, m, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Revenue/cost/profit for a calendar month, by role. Shifts that already
 * have a timesheet use its realized minute buckets (accurate to actual
 * clock times); shifts that don't yet are treated as a forecast from their
 * scheduled span.
 */
export async function getInsightsSummary(monthKey: string): Promise<InsightsSummary> {
  const startKey = monthKey;
  const endKey = nextMonthKey(monthKey);
  const startUtc = awstDateTimeToUtc(`${startKey}-01`, 0, 0);
  const endUtc = awstDateTimeToUtc(`${endKey}-01`, 0, 0);

  const supabase = await createClient();
  const [roleRates, holidayRows, { data }] = await Promise.all([
    listRoleRates(),
    listPublicHolidaysInRange(`${startKey}-01`, `${endKey}-01`),
    supabase
      .from("shifts")
      .select(
        "start_at, end_at, break_minutes, classification_id, confirm_status, " +
          "classification:classifications!shifts_classification_id_fkey(id, name), " +
          "timesheet:timesheets!timesheets_shift_id_fkey(ordinary_minutes, saturday_minutes, sunday_minutes, public_holiday_minutes)",
      )
      .gte("start_at", startUtc)
      .lt("start_at", endUtc),
  ]);

  const shifts = (data ?? []) as unknown as ShiftForInsights[];
  const holidaySet = new Set(holidayRows.map((h) => h.holiday_date));

  const byRole = new Map<string, RoleBreakdown>();
  let totalRevenue = 0;
  let totalCost = 0;
  let realizedRevenue = 0;
  let scheduledRevenue = 0;
  let shiftsMissingRates = 0;

  for (const s of shifts) {
    if (s.confirm_status === "cancelled" || !s.classification_id) continue;
    const rates = roleRates[s.classification_id] ?? null;

    let minutes: number;
    let cost: number | null;
    let revenue: number | null;
    let missing: boolean;

    if (s.timesheet) {
      const buckets = {
        ordinary: s.timesheet.ordinary_minutes,
        saturday: s.timesheet.saturday_minutes,
        sunday: s.timesheet.sunday_minutes,
        public_holiday: s.timesheet.public_holiday_minutes,
      };
      minutes = buckets.ordinary + buckets.saturday + buckets.sunday + buckets.public_holiday;
      const money = moneyFromBuckets(buckets, rates);
      cost = money.cost;
      revenue = money.revenue;
      missing = cost == null || revenue == null;
      realizedRevenue += revenue ?? 0;
    } else {
      const money = shiftMoney(s.start_at, s.end_at, s.break_minutes, rates, holidaySet);
      minutes = money.minutes;
      cost = money.cost;
      revenue = money.revenue;
      missing = money.rateMissing;
      scheduledRevenue += revenue ?? 0;
    }

    if (missing) shiftsMissingRates++;
    totalRevenue += revenue ?? 0;
    totalCost += cost ?? 0;

    const key = s.classification_id;
    const prior = byRole.get(key);
    const nextRevenue = (prior?.revenue ?? 0) + (revenue ?? 0);
    const nextCost = (prior?.cost ?? 0) + (cost ?? 0);
    byRole.set(key, {
      classificationId: key,
      roleName: s.classification?.name ?? "Unknown role",
      minutes: (prior?.minutes ?? 0) + minutes,
      revenue: round2(nextRevenue),
      cost: round2(nextCost),
      margin: round2(nextRevenue - nextCost),
      hasIncompleteRates: (prior?.hasIncompleteRates ?? false) || missing,
    });
  }

  return {
    totalRevenue: round2(totalRevenue),
    totalCost: round2(totalCost),
    totalProfit: round2(totalRevenue - totalCost),
    realizedRevenue: round2(realizedRevenue),
    scheduledRevenue: round2(scheduledRevenue),
    byRole: Array.from(byRole.values()).sort((a, b) => b.revenue - a.revenue),
    shiftsMissingRates,
  };
}

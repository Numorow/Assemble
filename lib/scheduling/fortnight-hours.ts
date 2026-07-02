// Rostered-hours-per-pay-fortnight, shown beside crew names in the scheduler.
// Pay periods are fixed 14-day tiles; where pay_periods rows don't exist yet
// (payroll creates them lazily) we extrapolate the tiling from an anchor
// start_date so totals always render, and stay aligned once rows appear.

import { dayDelta, awstDayKey } from "@/lib/time/awst";
import { scheduledMinutes } from "@/lib/time/duration";

export type FortnightWindow = {
  /** Inclusive AWST day keys, e.g. "2026-07-06". */
  start: string;
  end: string;
};

export type FortnightHours = {
  windows: FortnightWindow[];
  /** employeeId -> rostered minutes per window (same order as `windows`). */
  totals: Record<string, number[]>;
};

export type TotalsShift = {
  assigned_employee_id: string | null;
  start_at: string;
  end_at: string;
  break_minutes: number;
};

function addDays(dayKey: string, n: number): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

function lastDayOfMonth(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  return `${monthKey}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
}

/** The 14-day windows (anchored on `anchorStart`) that overlap the month. */
export function fortnightWindowsForMonth(
  monthKey: string,
  anchorStart: string,
): FortnightWindow[] {
  const monthStart = `${monthKey}-01`;
  const monthEnd = lastDayOfMonth(monthKey);
  const firstIndex = Math.floor(dayDelta(anchorStart, monthStart) / 14);
  const windows: FortnightWindow[] = [];
  for (let i = firstIndex; ; i++) {
    const start = addDays(anchorStart, i * 14);
    if (start > monthEnd) break;
    windows.push({ start, end: addDays(start, 13) });
  }
  return windows;
}

/** Sum rostered minutes per employee per window (shift belongs to the window
 *  of its AWST start day; cancelled/unassigned shifts must be pre-filtered). */
export function computeFortnightTotals(
  shifts: TotalsShift[],
  windows: FortnightWindow[],
): Record<string, number[]> {
  const totals: Record<string, number[]> = {};
  for (const s of shifts) {
    if (!s.assigned_employee_id) continue;
    const dk = awstDayKey(s.start_at);
    const idx = windows.findIndex((w) => dk >= w.start && dk <= w.end);
    if (idx === -1) continue;
    if (!totals[s.assigned_employee_id]) {
      totals[s.assigned_employee_id] = windows.map(() => 0);
    }
    totals[s.assigned_employee_id][idx] += scheduledMinutes(
      s.start_at,
      s.end_at,
      s.break_minutes,
    );
  }
  return totals;
}

/** "6 Jul – 19 Jul" for tooltips. */
export function formatWindowRange(w: FortnightWindow): string {
  const fmt = (dayKey: string) => {
    const [y, m, d] = dayKey.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-AU", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  };
  return `${fmt(w.start)} – ${fmt(w.end)}`;
}

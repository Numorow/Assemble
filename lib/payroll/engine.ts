// Pay-rule engine (pure, AWST-aware) — modeled on lib/scheduling/conflicts.ts.
// Hours-only: classifies each shift's worked minutes into award buckets and
// applies a fortnightly ordinary-hours cap (excess weekday hours -> overtime).
// No dollar amounts. TOIL is not accrued in this phase (always 0).
import { awstDayKey, awstDayOfWeek } from "@/lib/time/awst";
import { ORDINARY_MINUTES_FORTNIGHT } from "@/lib/constants/payroll";

export type EngineRow = {
  id: string;
  /** ISO instant of the shift start (used for AWST day classification + ordering). */
  shiftStartIso: string;
  /** Actual worked minutes (already net of breaks). */
  workedMinutes: number;
};

export type EngineBuckets = {
  ordinary: number;
  overtime: number;
  saturday: number;
  sunday: number;
  public_holiday: number;
  toil: number;
};

export type EngineResult = { id: string } & EngineBuckets;

export type DayType = "public_holiday" | "saturday" | "sunday" | "weekday";

/** Day classification by the shift's AWST calendar day. */
export function dayTypeOf(shiftStartIso: string, holidays: Set<string>): DayType {
  if (holidays.has(awstDayKey(shiftStartIso))) return "public_holiday";
  const dow = awstDayOfWeek(shiftStartIso); // 0=Sun … 6=Sat
  if (dow === 6) return "saturday";
  if (dow === 0) return "sunday";
  return "weekday";
}

const empty = (id: string): EngineResult => ({
  id,
  ordinary: 0,
  overtime: 0,
  saturday: 0,
  sunday: 0,
  public_holiday: 0,
  toil: 0,
});

/**
 * Classify a fortnight's worth of rows for one employee.
 * - Saturday / Sunday / public-holiday minutes go wholly to their own bucket
 *   and do NOT count toward the ordinary cap.
 * - Weekday minutes are ordinary up to `ordinaryCapMins` across the period (in
 *   chronological order); the remainder is overtime.
 * Returns one result per input row, in the original input order.
 */
export function classifyPeriod(
  rows: EngineRow[],
  holidays: Set<string>,
  ordinaryCapMins: number = ORDINARY_MINUTES_FORTNIGHT,
): EngineResult[] {
  const ordered = [...rows].sort((a, b) =>
    a.shiftStartIso.localeCompare(b.shiftStartIso),
  );
  let ordinarySoFar = 0;
  const byId = new Map<string, EngineResult>();

  for (const row of ordered) {
    const res = empty(row.id);
    const minutes = Math.max(0, Math.round(row.workedMinutes));
    switch (dayTypeOf(row.shiftStartIso, holidays)) {
      case "public_holiday":
        res.public_holiday = minutes;
        break;
      case "saturday":
        res.saturday = minutes;
        break;
      case "sunday":
        res.sunday = minutes;
        break;
      default: {
        const remaining = Math.max(0, ordinaryCapMins - ordinarySoFar);
        res.ordinary = Math.min(minutes, remaining);
        res.overtime = minutes - res.ordinary;
        ordinarySoFar += res.ordinary;
      }
    }
    byId.set(row.id, res);
  }

  return rows.map((r) => byId.get(r.id)!);
}

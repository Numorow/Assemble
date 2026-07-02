// Role pay/charge rate money math. Built on the existing day-classification
// primitive (dayTypeOf) and the existing net-minutes primitive
// (scheduledMinutes) — no day-classification logic is duplicated here.
import { dayTypeOf, type DayType } from "@/lib/payroll/engine";
import { scheduledMinutes } from "@/lib/time/duration";

/** The 8 role-level rate columns on `classifications`. NULL = not configured. */
export type RoleRates = {
  pay_rate_ordinary: number | null;
  pay_rate_saturday: number | null;
  pay_rate_sunday: number | null;
  pay_rate_public_holiday: number | null;
  charge_rate_ordinary: number | null;
  charge_rate_saturday: number | null;
  charge_rate_sunday: number | null;
  charge_rate_public_holiday: number | null;
};

const PAY_FIELD: Record<DayType, keyof RoleRates> = {
  weekday: "pay_rate_ordinary",
  saturday: "pay_rate_saturday",
  sunday: "pay_rate_sunday",
  public_holiday: "pay_rate_public_holiday",
};

const CHARGE_FIELD: Record<DayType, keyof RoleRates> = {
  weekday: "charge_rate_ordinary",
  saturday: "charge_rate_saturday",
  sunday: "charge_rate_sunday",
  public_holiday: "charge_rate_public_holiday",
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export type ShiftMoney = {
  minutes: number;
  dayType: DayType;
  payRate: number | null;
  chargeRate: number | null;
  /** null when payRate is null (rate not configured for this tier). */
  cost: number | null;
  /** null when chargeRate is null (rate not configured for this tier). */
  revenue: number | null;
  /** true if either the pay or charge rate for this shift's tier is unset. */
  rateMissing: boolean;
};

/**
 * Classify one shift by its wall-clock span and compute cost/revenue from
 * its role's rates. Works from just start/end/break — no timesheet row
 * required — so it applies equally to scheduled (future) shifts and to
 * shifts that haven't generated a timesheet yet.
 */
export function shiftMoney(
  startIso: string,
  endIso: string,
  breakMinutes: number,
  rates: RoleRates | null,
  holidays: Set<string>,
): ShiftMoney {
  const minutes = scheduledMinutes(startIso, endIso, breakMinutes);
  const dayType = dayTypeOf(startIso, holidays);
  const payRate = rates ? rates[PAY_FIELD[dayType]] : null;
  const chargeRate = rates ? rates[CHARGE_FIELD[dayType]] : null;
  const hours = minutes / 60;
  return {
    minutes,
    dayType,
    payRate,
    chargeRate,
    cost: payRate != null ? round2(hours * payRate) : null,
    revenue: chargeRate != null ? round2(hours * chargeRate) : null,
    rateMissing: payRate == null || chargeRate == null,
  };
}

/** Aggregate a list of per-shift money breakdowns into period totals. */
export function summarizeShiftMoney(items: ShiftMoney[]) {
  return items.reduce(
    (acc, m) => ({
      totalMinutes: acc.totalMinutes + m.minutes,
      totalCost: round2(acc.totalCost + (m.cost ?? 0)),
      totalRevenue: round2(acc.totalRevenue + (m.revenue ?? 0)),
      shiftsMissingRate: acc.shiftsMissingRate + (m.rateMissing ? 1 : 0),
    }),
    { totalMinutes: 0, totalCost: 0, totalRevenue: 0, shiftsMissingRate: 0 },
  );
}

export type MinuteBuckets = {
  ordinary: number;
  saturday: number;
  sunday: number;
  public_holiday: number;
};

/**
 * Money from an already-known pay-category minute split (e.g. a timesheet's
 * ordinary/saturday/sunday/public_holiday_minutes, which reflect actual
 * clock times). Use this for realized/worked shifts instead of re-deriving
 * the day type from start/end, since the timesheet is the source of truth
 * once a shift has been worked.
 */
export function moneyFromBuckets(
  buckets: MinuteBuckets,
  rates: RoleRates | null,
): { cost: number | null; revenue: number | null } {
  if (!rates) return { cost: null, revenue: null };
  const tiers: [number, keyof RoleRates, keyof RoleRates][] = [
    [buckets.ordinary, "pay_rate_ordinary", "charge_rate_ordinary"],
    [buckets.saturday, "pay_rate_saturday", "charge_rate_saturday"],
    [buckets.sunday, "pay_rate_sunday", "charge_rate_sunday"],
    [buckets.public_holiday, "pay_rate_public_holiday", "charge_rate_public_holiday"],
  ];
  let cost = 0;
  let revenue = 0;
  let anyMissing = false;
  for (const [mins, payKey, chargeKey] of tiers) {
    if (!mins) continue;
    const pay = rates[payKey];
    const charge = rates[chargeKey];
    if (pay == null || charge == null) {
      anyMissing = true;
      continue;
    }
    cost += (mins / 60) * pay;
    revenue += (mins / 60) * charge;
  }
  return {
    cost: anyMissing ? null : round2(cost),
    revenue: anyMissing ? null : round2(revenue),
  };
}

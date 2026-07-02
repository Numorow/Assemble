import { test } from "node:test";
import assert from "node:assert/strict";
import { shiftMoney, summarizeShiftMoney, moneyFromBuckets, type RoleRates } from "./rates";

// AWST morning ISO for a given calendar day (anchor Monday is 2026-06-29).
const iso = (day: string, time = "09:00:00") => `${day}T${time}+08:00`;

const fullRates: RoleRates = {
  pay_rate_ordinary: 35,
  pay_rate_saturday: 45,
  pay_rate_sunday: 55,
  pay_rate_public_holiday: 65,
  charge_rate_ordinary: 60,
  charge_rate_saturday: 75,
  charge_rate_sunday: 90,
  charge_rate_public_holiday: 105,
};

test("shiftMoney: weekday 8h shift computes ordinary cost/revenue", () => {
  const m = shiftMoney(iso("2026-06-30"), iso("2026-06-30", "17:00:00"), 0, fullRates, new Set());
  assert.equal(m.dayType, "weekday");
  assert.equal(m.minutes, 480);
  assert.equal(m.cost, 280); // 8h * $35
  assert.equal(m.revenue, 480); // 8h * $60
  assert.equal(m.rateMissing, false);
});

test("shiftMoney: Saturday shift uses the Saturday tier", () => {
  const m = shiftMoney(iso("2026-07-04"), iso("2026-07-04", "17:00:00"), 0, fullRates, new Set());
  assert.equal(m.dayType, "saturday");
  assert.equal(m.cost, 360); // 8h * $45
  assert.equal(m.revenue, 600); // 8h * $75
});

test("shiftMoney: public holiday overrides day-of-week", () => {
  const m = shiftMoney(
    iso("2026-06-30"),
    iso("2026-06-30", "17:00:00"),
    0,
    fullRates,
    new Set(["2026-06-30"]),
  );
  assert.equal(m.dayType, "public_holiday");
  assert.equal(m.cost, 520); // 8h * $65
  assert.equal(m.revenue, 840); // 8h * $105
});

test("shiftMoney: break minutes reduce paid hours", () => {
  const m = shiftMoney(iso("2026-06-30"), iso("2026-06-30", "17:00:00"), 60, fullRates, new Set());
  assert.equal(m.minutes, 420); // 8h - 1h break
  assert.equal(m.cost, 245); // 7h * $35
});

test("shiftMoney: null rates -> null cost/revenue and rateMissing true", () => {
  const m = shiftMoney(iso("2026-06-30"), iso("2026-06-30", "17:00:00"), 0, null, new Set());
  assert.equal(m.cost, null);
  assert.equal(m.revenue, null);
  assert.equal(m.rateMissing, true);
});

test("shiftMoney: partially-configured role (one tier unset) flags rateMissing on that tier", () => {
  const partial: RoleRates = { ...fullRates, charge_rate_saturday: null };
  const weekday = shiftMoney(iso("2026-06-30"), iso("2026-06-30", "17:00:00"), 0, partial, new Set());
  assert.equal(weekday.rateMissing, false); // weekday tier fully configured
  const saturday = shiftMoney(iso("2026-07-04"), iso("2026-07-04", "17:00:00"), 0, partial, new Set());
  assert.equal(saturday.revenue, null);
  assert.equal(saturday.rateMissing, true);
});

test("summarizeShiftMoney: aggregates totals and counts missing-rate shifts", () => {
  const items = [
    shiftMoney(iso("2026-06-30"), iso("2026-06-30", "17:00:00"), 0, fullRates, new Set()),
    shiftMoney(iso("2026-07-04"), iso("2026-07-04", "17:00:00"), 0, null, new Set()),
  ];
  const summary = summarizeShiftMoney(items);
  assert.equal(summary.totalMinutes, 960);
  assert.equal(summary.totalCost, 280); // only the rated shift contributes
  assert.equal(summary.totalRevenue, 480);
  assert.equal(summary.shiftsMissingRate, 1);
});

test("moneyFromBuckets: multiplies each tier's minutes by its rate", () => {
  const { cost, revenue } = moneyFromBuckets(
    { ordinary: 480, saturday: 0, sunday: 0, public_holiday: 0 },
    fullRates,
  );
  assert.equal(cost, 280);
  assert.equal(revenue, 480);
});

test("moneyFromBuckets: mixed tiers sum correctly", () => {
  const { cost, revenue } = moneyFromBuckets(
    { ordinary: 240, saturday: 240, sunday: 0, public_holiday: 0 },
    fullRates,
  );
  assert.equal(cost, 140 + 180); // 4h*$35 + 4h*$45
  assert.equal(revenue, 240 + 300); // 4h*$60 + 4h*$75
});

test("moneyFromBuckets: unused (zero-minute) tiers don't force a missing-rate null", () => {
  const partial: RoleRates = { ...fullRates, pay_rate_sunday: null };
  const { cost, revenue } = moneyFromBuckets(
    { ordinary: 480, saturday: 0, sunday: 0, public_holiday: 0 },
    partial,
  );
  assert.equal(cost, 280);
  assert.equal(revenue, 480);
});

test("moneyFromBuckets: a used tier with a missing rate nulls the whole result", () => {
  const partial: RoleRates = { ...fullRates, pay_rate_sunday: null };
  const { cost, revenue } = moneyFromBuckets(
    { ordinary: 240, saturday: 0, sunday: 240, public_holiday: 0 },
    partial,
  );
  assert.equal(cost, null);
  assert.equal(revenue, null);
});

test("moneyFromBuckets: null rates -> null cost/revenue", () => {
  const { cost, revenue } = moneyFromBuckets(
    { ordinary: 480, saturday: 0, sunday: 0, public_holiday: 0 },
    null,
  );
  assert.equal(cost, null);
  assert.equal(revenue, null);
});

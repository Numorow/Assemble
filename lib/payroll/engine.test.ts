import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyPeriod, dayTypeOf } from "./engine";

// AWST morning ISO for a given calendar day (anchor Monday is 2026-06-29).
const iso = (day: string) => `${day}T06:00:00+08:00`;
const sum = (rows: { ordinary?: number; overtime?: number }[], k: "ordinary" | "overtime") =>
  rows.reduce((s, r) => s + (r[k] ?? 0), 0);

test("day classification by AWST day", () => {
  assert.equal(dayTypeOf(iso("2026-06-30"), new Set()), "weekday"); // Tue
  assert.equal(dayTypeOf(iso("2026-07-04"), new Set()), "saturday"); // Sat
  assert.equal(dayTypeOf(iso("2026-07-05"), new Set()), "sunday"); // Sun
  assert.equal(dayTypeOf(iso("2026-06-30"), new Set(["2026-06-30"])), "public_holiday");
});

test("weekday hours are ordinary", () => {
  const [r] = classifyPeriod(
    [{ id: "a", shiftStartIso: iso("2026-06-30"), workedMinutes: 480 }],
    new Set(),
  );
  assert.equal(r.ordinary, 480);
  assert.equal(r.overtime, 0);
});

test("Saturday/Sunday go to their buckets and are excluded from the cap", () => {
  const res = classifyPeriod(
    [
      { id: "sat", shiftStartIso: iso("2026-07-04"), workedMinutes: 600 },
      { id: "sun", shiftStartIso: iso("2026-07-05"), workedMinutes: 600 },
    ],
    new Set(),
  );
  const sat = res.find((r) => r.id === "sat")!;
  const sun = res.find((r) => r.id === "sun")!;
  assert.equal(sat.saturday, 600);
  assert.equal(sat.ordinary, 0);
  assert.equal(sun.sunday, 600);
  assert.equal(sun.ordinary, 0);
});

test("public holiday overrides a weekday", () => {
  const [r] = classifyPeriod(
    [{ id: "a", shiftStartIso: iso("2026-06-30"), workedMinutes: 480 }],
    new Set(["2026-06-30"]),
  );
  assert.equal(r.public_holiday, 480);
  assert.equal(r.ordinary, 0);
});

test("weekday hours over 76h/fortnight spill to overtime, chronologically", () => {
  const res = classifyPeriod(
    [
      { id: "1", shiftStartIso: iso("2026-06-30"), workedMinutes: 4000 },
      { id: "2", shiftStartIso: iso("2026-07-01"), workedMinutes: 400 },
      { id: "3", shiftStartIso: iso("2026-07-02"), workedMinutes: 400 },
    ],
    new Set(),
  );
  const byId = Object.fromEntries(res.map((r) => [r.id, r]));
  assert.equal(byId["1"].ordinary, 4000);
  assert.equal(byId["2"].ordinary, 400); // 4400 cumulative
  assert.equal(byId["3"].ordinary, 160); // 4560 cap reached
  assert.equal(byId["3"].overtime, 240);
  assert.equal(sum(res, "ordinary"), 4560);
  assert.equal(sum(res, "overtime"), 240);
});

test("OT accrues by date order regardless of input order", () => {
  const res = classifyPeriod(
    [
      { id: "late", shiftStartIso: iso("2026-07-02"), workedMinutes: 400 },
      { id: "early", shiftStartIso: iso("2026-06-30"), workedMinutes: 4400 },
    ],
    new Set(),
  );
  // results keep input order
  assert.deepEqual(res.map((r) => r.id), ["late", "early"]);
  const byId = Object.fromEntries(res.map((r) => [r.id, r]));
  // early (4400) fills ordinary first; late gets 160 ordinary + 240 OT
  assert.equal(byId["early"].ordinary, 4400);
  assert.equal(byId["late"].ordinary, 160);
  assert.equal(byId["late"].overtime, 240);
});

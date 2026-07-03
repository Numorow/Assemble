import { test } from "node:test";
import assert from "node:assert/strict";
import { draftQuote } from "./quote";
import type { RoleRates } from "@/lib/payroll/rates";

const RATES: RoleRates = {
  pay_rate_ordinary: 40,
  pay_rate_saturday: 50,
  pay_rate_sunday: 55,
  pay_rate_public_holiday: 80,
  charge_rate_ordinary: 55,
  charge_rate_saturday: 69,
  charge_rate_sunday: 74,
  charge_rate_public_holiday: 110,
};

function ratesMap() {
  return new Map([
    ["general crew", { ...RATES, name: "General Crew" }],
    [
      "lead",
      {
        ...RATES,
        name: "Lead",
        charge_rate_ordinary: 85,
        charge_rate_saturday: null, // deliberately unconfigured
      },
    ],
  ]);
}

test("crew lines × charge rates + management fee, GST and deposit", () => {
  const q = draftQuote(
    {
      client_name: "City of Perth",
      event_name: "Summer Nights",
      lines: [
        { classification_name: "General Crew", time_band: "weekday", hours: 8, crew_count: 4 },
        { classification_name: "Lead", time_band: "weekday", hours: 8 },
      ],
      management_fee: 1000,
    },
    ratesMap(),
  );
  // 4×8×55 = 1760, 1×8×85 = 680, +1000 fee = 3440 ex GST
  assert.equal(q.totals.crew_ex_gst, 2440);
  assert.equal(q.totals.subtotal_ex_gst, 3440);
  assert.equal(q.totals.gst, 344);
  assert.equal(q.totals.total_inc_gst, 3784);
  assert.equal(q.totals.deposit, 946); // default 25%
  assert.equal(q.warnings.length, 0);
  assert.ok(q.markdown.includes("| General Crew |"));
  assert.ok(q.markdown.includes("GST (10%)"));
});

test("missing charge rate is skipped with a warning, not silently $0", () => {
  const q = draftQuote(
    {
      client_name: "X",
      event_name: "Y",
      lines: [{ classification_name: "Lead", time_band: "saturday", hours: 8 }],
    },
    ratesMap(),
  );
  assert.equal(q.totals.subtotal_ex_gst, 0);
  assert.equal(q.warnings.length, 1);
  assert.ok(q.warnings[0].includes("Saturday"));
});

test("rate_override wins over the rate card and is labelled negotiated", () => {
  const q = draftQuote(
    {
      client_name: "RASWA",
      event_name: "Perth Royal Show",
      lines: [
        {
          classification_name: "General Crew",
          time_band: "weekday",
          hours: 10,
          crew_count: 2,
          rate_override: 53,
        },
      ],
      deposit_percent: 50,
      validity_days: 14,
    },
    ratesMap(),
  );
  assert.equal(q.totals.crew_ex_gst, 1060);
  assert.equal(q.totals.deposit, Math.round(1060 * 1.1 * 0.5 * 100) / 100);
  assert.ok(q.markdown.includes("negotiated rate"));
  assert.ok(q.markdown.includes("valid 14 days"));
});

test("unknown role warns and is skipped", () => {
  const q = draftQuote(
    {
      client_name: "X",
      event_name: "Y",
      lines: [{ classification_name: "Wizard", time_band: "weekday", hours: 8 }],
    },
    ratesMap(),
  );
  assert.equal(q.totals.subtotal_ex_gst, 0);
  assert.ok(q.warnings[0].includes("Wizard"));
});

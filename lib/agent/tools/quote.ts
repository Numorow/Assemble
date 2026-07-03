// Pure quote math for the draft_quote tool. No I/O — unit-testable.
// Lines are crew roles × a time band × hours × the role's client charge rate
// (from classifications.charge_rate_*), plus optional fixed-fee lines.

import type { RoleRates } from "@/lib/payroll/rates";

export type TimeBand = "weekday" | "saturday" | "sunday" | "public_holiday";

export const TIME_BAND_LABELS: Record<TimeBand, string> = {
  weekday: "Weekday",
  saturday: "Saturday",
  sunday: "Sunday",
  public_holiday: "Public holiday",
};

const CHARGE_FIELD: Record<TimeBand, keyof RoleRates> = {
  weekday: "charge_rate_ordinary",
  saturday: "charge_rate_saturday",
  sunday: "charge_rate_sunday",
  public_holiday: "charge_rate_public_holiday",
};

export type QuoteLineInput = {
  classification_name: string;
  time_band: TimeBand;
  hours: number;
  crew_count?: number;
  /** Client-specific negotiated rate; otherwise the role's charge rate. */
  rate_override?: number;
  description?: string;
};

export type QuoteInput = {
  client_name: string;
  event_name: string;
  event_dates?: string;
  lines: QuoteLineInput[];
  management_fee?: number;
  management_fee_description?: string;
  deposit_percent?: number;
  validity_days?: number;
  notes?: string;
};

export type QuoteResult = {
  markdown: string;
  totals: {
    crew_ex_gst: number;
    fees_ex_gst: number;
    subtotal_ex_gst: number;
    gst: number;
    total_inc_gst: number;
    deposit: number;
  };
  warnings: string[];
};

const GST_RATE = 0.1;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function money(n: number): string {
  return `$${n.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * @param roleRates classification name (lowercased) → its rate columns.
 */
export function draftQuote(
  input: QuoteInput,
  roleRates: Map<string, RoleRates & { name: string }>,
): QuoteResult {
  const warnings: string[] = [];
  const depositPercent = input.deposit_percent ?? 25;
  const validityDays = input.validity_days ?? 30;

  type Line = {
    label: string;
    detail: string;
    rate: number;
    hours: number;
    crew: number;
    total: number;
  };
  const lines: Line[] = [];

  for (const l of input.lines) {
    const crew = Math.max(1, Math.round(l.crew_count ?? 1));
    const role = roleRates.get(l.classification_name.trim().toLowerCase());
    let rate = l.rate_override ?? null;
    let label = role?.name ?? l.classification_name;
    if (rate == null) {
      if (!role) {
        warnings.push(
          `No role called "${l.classification_name}" — line skipped. Use get_rate_card for exact names.`,
        );
        continue;
      }
      const fromCard = role[CHARGE_FIELD[l.time_band]];
      if (fromCard == null) {
        warnings.push(
          `"${role.name}" has no ${TIME_BAND_LABELS[l.time_band]} charge rate configured — line skipped. Set it in Settings or pass rate_override.`,
        );
        continue;
      }
      rate = Number(fromCard);
    }
    if (l.rate_override != null) label += " (negotiated rate)";
    if (!(l.hours > 0)) {
      warnings.push(`"${l.classification_name}": hours must be > 0 — line skipped.`);
      continue;
    }
    lines.push({
      label,
      detail:
        l.description ??
        `${crew} × ${l.hours}h · ${TIME_BAND_LABELS[l.time_band]}`,
      rate,
      hours: l.hours,
      crew,
      total: round2(rate * l.hours * crew),
    });
  }

  const crewTotal = round2(lines.reduce((s, l) => s + l.total, 0));
  const fees = round2(input.management_fee ?? 0);
  const subtotal = round2(crewTotal + fees);
  const gst = round2(subtotal * GST_RATE);
  const total = round2(subtotal + gst);
  const deposit = round2(total * (depositPercent / 100));

  const md: string[] = [
    `## Quote — ${input.event_name}`,
    "",
    `**Client:** ${input.client_name}${input.event_dates ? ` · **Dates:** ${input.event_dates}` : ""}`,
    "",
    "| Item | Detail | Rate | Line total (ex GST) |",
    "| --- | --- | --- | --- |",
  ];
  for (const l of lines) {
    md.push(
      `| ${l.label} | ${l.detail} | ${money(l.rate)}/hr | ${money(l.total)} |`,
    );
  }
  if (fees > 0) {
    md.push(
      `| ${input.management_fee_description ?? "Event + site management"} | Fixed fee | — | ${money(fees)} |`,
    );
  }
  md.push(
    "",
    `| | |`,
    `| --- | ---: |`,
    `| Subtotal (ex GST) | **${money(subtotal)}** |`,
    `| GST (10%) | ${money(gst)} |`,
    `| **Total (inc GST)** | **${money(total)}** |`,
    "",
    `**Terms:** valid ${validityDays} days · ${depositPercent}% deposit (${money(deposit)}) to confirm · balance per standard Kyron Events terms.`,
  );
  if (input.notes) md.push("", `_${input.notes}_`);

  return {
    markdown: md.join("\n"),
    totals: {
      crew_ex_gst: crewTotal,
      fees_ex_gst: fees,
      subtotal_ex_gst: subtotal,
      gst,
      total_inc_gst: total,
      deposit,
    },
    warnings,
  };
}

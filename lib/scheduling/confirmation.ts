// Plain-text shift confirmations the admin can copy from the schedule and paste
// into an email/SMS. Pure + client-safe (only type imports + AWST formatters).
import { formatAwstDate, formatAwstTime } from "@/lib/time/awst";
import type { ScheduleShift } from "@/lib/queries/schedule";

function crewName(s: ScheduleShift): string {
  return (
    s.employee?.profile?.preferred_name ||
    s.employee?.profile?.full_name ||
    "Unassigned"
  );
}

/** Single-shift confirmation block, ready to paste into an email/SMS. */
export function formatShiftConfirmation(s: ScheduleShift): string {
  const lines = [
    `${s.event?.name ?? "Shift"} — ${formatAwstDate(s.start_at)}`,
    `Time: ${formatAwstTime(s.start_at)}–${formatAwstTime(s.end_at)} (AWST)`,
  ];
  if (s.classification?.name) lines.push(`Role: ${s.classification.name}`);
  if (s.location) lines.push(`Location: ${s.location}`);
  if (s.report_to) lines.push(`Report to: ${s.report_to}`);
  if (s.notes) lines.push(`Notes: ${s.notes}`);
  return lines.join("\n");
}

/**
 * A roster of confirmations grouped by crew member, sorted by name then time —
 * for copying the whole schedule into a confirmation email. Skips cancelled and
 * unassigned shifts; `publishedOnly` limits it to shifts that have been published.
 */
export function formatScheduleConfirmations(
  shifts: ScheduleShift[],
  opts: { publishedOnly?: boolean } = {},
): string {
  const relevant = shifts.filter(
    (s) =>
      s.confirm_status !== "cancelled" &&
      s.assigned_employee_id &&
      (!opts.publishedOnly || s.published_at),
  );

  const byCrew = new Map<string, ScheduleShift[]>();
  for (const s of relevant) {
    const key = s.assigned_employee_id!;
    if (!byCrew.has(key)) byCrew.set(key, []);
    byCrew.get(key)!.push(s);
  }

  const groups = Array.from(byCrew.values()).map((list) => {
    list.sort((a, b) => a.start_at.localeCompare(b.start_at));
    const lines = [crewName(list[0])];
    for (const s of list) {
      const parts = [
        formatAwstDate(s.start_at),
        `${formatAwstTime(s.start_at)}–${formatAwstTime(s.end_at)}`,
        s.event?.name ?? "Shift",
      ];
      if (s.classification?.name) parts.push(s.classification.name);
      if (s.location) parts.push(`@ ${s.location}`);
      lines.push(`  • ${parts.join(" · ")}`);
    }
    return { name: lines[0], text: lines.join("\n") };
  });
  groups.sort((a, b) => a.name.localeCompare(b.name));
  return groups.map((g) => g.text).join("\n\n");
}

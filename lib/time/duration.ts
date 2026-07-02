// Pure duration helpers (no timezone math — see awst.ts for wall-clock).

/** Whole hours, rounded: "34h". For compact displays where minutes are noise. */
export function minutesToWholeH(mins: number): string {
  return `${Math.round(Math.max(0, mins) / 60)}h`;
}

/** "7h 30m" / "45m" / "8h". Negative or zero -> "0m". */
export function minutesToHm(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h && rem) return `${h}h ${rem}m`;
  if (h) return `${h}h`;
  return `${rem}m`;
}

/** Scheduled paid minutes for a shift (gross span minus break). */
export function scheduledMinutes(
  startIso: string,
  endIso: string,
  breakMinutes = 0,
): number {
  const gross = (new Date(endIso).getTime() - new Date(startIso).getTime()) / 60000;
  return Math.max(0, Math.round(gross - breakMinutes));
}

/** Worked minutes so far from a clock entry (uses now() if still clocked in). */
export function workedMinutes(entry: {
  clock_in_at: string | null;
  clock_out_at: string | null;
  break_minutes: number;
  break_started_at?: string | null;
  break_ended_at?: string | null;
}): number {
  if (!entry.clock_in_at) return 0;
  const end = entry.clock_out_at
    ? new Date(entry.clock_out_at).getTime()
    : Date.now();
  const gross = (end - new Date(entry.clock_in_at).getTime()) / 60000;
  // Include an open (unfinished) break in the deduction.
  let breakMin = entry.break_minutes ?? 0;
  if (entry.break_started_at && !entry.break_ended_at && !entry.clock_out_at) {
    breakMin += (Date.now() - new Date(entry.break_started_at).getTime()) / 60000;
  }
  return Math.max(0, Math.round(gross - breakMin));
}

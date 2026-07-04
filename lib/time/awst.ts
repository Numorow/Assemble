// Australia/Perth (AWST) — fixed UTC+8, NO daylight saving. Shifts are stored
// as timestamptz (UTC instants); the scheduler reasons in AWST wall-clock.
// Because there is no DST, a fixed offset is exact and dependency-free.
// (If a DST region is ever added, replace this module with date-fns-tz.)

export const AWST_OFFSET_MIN = 8 * 60;
const MS = 60_000;
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const pad = (n: number) => String(n).padStart(2, "0");

/** A Date whose UTC fields read as the AWST wall-clock of `iso`. */
function toAwst(iso: string): Date {
  return new Date(new Date(iso).getTime() + AWST_OFFSET_MIN * MS);
}

/** "YYYY-MM-DD" calendar day of the instant, in AWST. */
export function awstDayKey(iso: string): string {
  const d = toAwst(iso);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** AWST wall-clock time-of-day. */
export function awstWallClock(iso: string): { hh: number; mm: number } {
  const d = toAwst(iso);
  return { hh: d.getUTCHours(), mm: d.getUTCMinutes() };
}

/** AWST day-of-week (0=Sun … 6=Sat). */
export function awstDayOfWeek(iso: string): number {
  return toAwst(iso).getUTCDay();
}

/** ISO UTC instant for an AWST wall-clock datetime. */
export function awstDateTimeToUtc(dayKey: string, hh: number, mm: number): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mm) - AWST_OFFSET_MIN * MS).toISOString();
}

/** Shift a "YYYY-MM-DD" day key by whole days. */
export function addDaysToDayKey(dayKey: string, deltaDays: number): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  const shifted = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`;
}

/** Whole-day difference (toKey − fromKey). */
export function dayDelta(fromKey: string, toKey: string): number {
  const [fy, fm, fd] = fromKey.split("-").map(Number);
  const [ty, tm, td] = toKey.split("-").map(Number);
  return Math.round(
    (Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / (24 * 60 * MS),
  );
}

/** Shift an instant by whole AWST days, preserving wall-clock time exactly. */
export function shiftIsoByDays(iso: string, deltaDays: number): string {
  if (!deltaDays) return new Date(iso).toISOString();
  const a = toAwst(iso);
  const utcMs =
    Date.UTC(
      a.getUTCFullYear(),
      a.getUTCMonth(),
      a.getUTCDate() + deltaDays,
      a.getUTCHours(),
      a.getUTCMinutes(),
      a.getUTCSeconds(),
      a.getUTCMilliseconds(),
    ) -
    AWST_OFFSET_MIN * MS;
  return new Date(utcMs).toISOString();
}

/**
 * Move a shift's start/end onto `targetDayKey`, preserving BOTH wall-clock times
 * and the duration (overnight shifts survive — both ends shift by the same delta).
 */
export function moveIsoRangeToDay(
  startIso: string,
  endIso: string,
  targetDayKey: string,
): { start: string; end: string } {
  const delta = dayDelta(awstDayKey(startIso), targetDayKey);
  return {
    start: shiftIsoByDays(startIso, delta),
    end: shiftIsoByDays(endIso, delta),
  };
}

/** UTC instant -> "YYYY-MM-DDTHH:MM" for a <input type="datetime-local"> (AWST). */
export function isoToAwstLocalInput(iso: string): string {
  const d = toAwst(iso);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** "YYYY-MM-DDTHH:MM" (interpreted as AWST) -> UTC ISO instant. */
export function awstLocalInputToIso(local: string): string {
  const [datePart, timePart] = local.split("T");
  const [hh, mm] = (timePart ?? "00:00").split(":").map(Number);
  return awstDateTimeToUtc(datePart, hh, mm);
}

export function formatAwstTime(iso: string): string {
  const { hh, mm } = awstWallClock(iso);
  const h12 = ((hh + 11) % 12) + 1;
  const ampm = hh < 12 ? "am" : "pm";
  return mm === 0 ? `${h12}${ampm}` : `${h12}:${pad(mm)}${ampm}`;
}

export function formatAwstDate(iso: string): string {
  const d = toAwst(iso);
  return `${DOW[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
}

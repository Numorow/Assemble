// Employee-side shift view predicates (AWST-aware where it matters).
import { awstDayKey } from "@/lib/time/awst";
import type { ShiftConfirmStatus, ClockStatus } from "@/lib/constants/shifts";

const HOUR = 3_600_000;

type ShiftLike = {
  start_at: string;
  end_at: string;
  clock_status: ClockStatus;
};

export function isSameAwstDay(aIso: string, bIso: string): boolean {
  return awstDayKey(aIso) === awstDayKey(bIso);
}

export function isPastShift(s: { end_at: string }, nowIso: string): boolean {
  return new Date(s.end_at).getTime() < new Date(nowIso).getTime();
}

export function isInProgress(s: ShiftLike, nowIso: string): boolean {
  const now = new Date(nowIso).getTime();
  return (
    new Date(s.start_at).getTime() <= now && now < new Date(s.end_at).getTime()
  );
}

/** Whether to surface clock-in/out controls for this shift right now. */
export function isClockable(s: ShiftLike, nowIso: string): boolean {
  if (s.clock_status === "clocked_in" || s.clock_status === "on_break")
    return true;
  if (s.clock_status === "clocked_out" || s.clock_status === "missed")
    return false;
  const now = new Date(nowIso).getTime();
  const start = new Date(s.start_at).getTime();
  const end = new Date(s.end_at).getTime();
  const withinWindow = now >= start - 2 * HOUR && now <= end + 8 * HOUR;
  return withinWindow || isSameAwstDay(s.start_at, nowIso);
}

/** Confirm states where the crew member can still accept/decline. */
export function isActionableConfirm(status: ShiftConfirmStatus): boolean {
  return status === "sent" || status === "viewed" || status === "no_response";
}

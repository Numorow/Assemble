import type { Database } from "@/lib/database.types";

export const BUSINESS_TIME_ZONE = "Australia/Perth";

export type ShiftConfirmStatus = Database["public"]["Enums"]["shift_confirm_status"];
export type ClockStatus = Database["public"]["Enums"]["clock_status"];

export const CONFIRM_STATUS_LABELS: Record<ShiftConfirmStatus, string> = {
  not_sent: "Not sent",
  sent: "Sent",
  viewed: "Viewed",
  accepted: "Accepted",
  declined: "Declined",
  no_response: "No response",
  cancelled: "Cancelled",
};

export const CONFIRM_STATUS_STYLES: Record<ShiftConfirmStatus, string> = {
  not_sent: "bg-muted text-muted-foreground",
  sent: "bg-info/10 text-info",
  viewed: "bg-info/10 text-info",
  accepted: "bg-success/10 text-success",
  declined: "bg-destructive/10 text-destructive",
  no_response: "bg-warning/15 text-warning",
  cancelled: "bg-muted text-muted-foreground line-through",
};

export const CLOCK_STATUS_LABELS: Record<ClockStatus, string> = {
  not_started: "Not started",
  clocked_in: "Clocked in",
  on_break: "On break",
  clocked_out: "Clocked out",
  missed: "Missed",
};

export const CLOCK_STATUS_STYLES: Record<ClockStatus, string> = {
  not_started: "bg-muted text-muted-foreground",
  clocked_in: "bg-success/10 text-success",
  on_break: "bg-warning/15 text-warning",
  clocked_out: "bg-info/10 text-info",
  missed: "bg-destructive/10 text-destructive",
};

/** Solid dot colours for the compact clock indicator on schedule chips. */
export const CLOCK_STATUS_DOT: Record<ClockStatus, string> = {
  not_started: "bg-muted-foreground/30",
  clocked_in: "bg-success",
  on_break: "bg-warning",
  clocked_out: "bg-info",
  missed: "bg-destructive",
};

/** Matches the shifts INSERT/UPDATE/DELETE RLS (has_role([super_admin,admin,scheduler])). */
export const SCHEDULE_MANAGER_ROLES = ["super_admin", "admin", "scheduler"] as const;
/** App-layer gate for editing/unlocking a locked shift (is_admin() equivalent). */
export const UNLOCK_ROLES = ["super_admin", "admin"] as const;

/** Visual status for a shift chip/row: unassigned wins regardless of publish
 *  state; cancelled shifts never glow. */
export type ShiftGlow = "published" | "unpublished" | "unassigned" | null;

export function getShiftGlow(shift: {
  assigned_employee_id: string | null;
  published_at: string | null;
  confirm_status: ShiftConfirmStatus;
}): ShiftGlow {
  if (shift.confirm_status === "cancelled") return null;
  if (!shift.assigned_employee_id) return "unassigned";
  return shift.published_at ? "published" : "unpublished";
}

/** Card/chip treatment (soft glow) — month grid. */
export const SHIFT_GLOW_CLASSES: Record<Exclude<ShiftGlow, null>, string> = {
  published: "glow-success border-success/30",
  unpublished: "glow-warning border-warning/40 bg-warning/5",
  unassigned: "border-muted-foreground/20",
};

/** Dense table-row treatment (left-border accent, no glow) — day view. */
export const SHIFT_GLOW_ROW_CLASSES: Record<Exclude<ShiftGlow, null>, string> = {
  published: "border-l-2 border-l-success",
  unpublished: "border-l-2 border-l-warning bg-warning/5",
  unassigned: "border-l-2 border-l-muted-foreground/30",
};

/** Fatigue heuristics (hours). */
export const MAX_DAILY_HOURS = 12;
export const MAX_WEEKLY_HOURS = 60;

export type ShiftInput = {
  eventId: string;
  assignedEmployeeId?: string;
  classificationId?: string;
  startLocal: string; // "YYYY-MM-DDTHH:MM" in AWST
  endLocal: string;
  breakMinutes?: number;
  location?: string;
  reportTo?: string;
  notes?: string;
};

export type ScheduleView = "month" | "day" | "unfilled" | "year";
export const SCHEDULE_VIEWS: ScheduleView[] = ["month", "day", "unfilled", "year"];
export const SCHEDULE_VIEW_LABELS: Record<ScheduleView, string> = {
  month: "Month grid",
  day: "Day",
  unfilled: "Unfilled",
  year: "Year",
};

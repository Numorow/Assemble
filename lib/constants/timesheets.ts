import type { Database } from "@/lib/database.types";

export type TimesheetStatus = Database["public"]["Enums"]["timesheet_status"];

export const TIMESHEET_STATUS_LABELS: Record<TimesheetStatus, string> = {
  created: "Created",
  published: "Published",
  accepted: "Accepted",
  clock_in: "Clocked in",
  clock_out: "Clocked out",
  generated: "Generated",
  site_lead_confirmed: "Confirmed",
  admin_review: "In review",
  payroll_approved: "Approved",
  exported: "Exported",
  locked: "Locked",
  rejected: "Disputed",
};

export const TIMESHEET_STATUS_STYLES: Record<TimesheetStatus, string> = {
  created: "bg-muted text-muted-foreground",
  published: "bg-muted text-muted-foreground",
  accepted: "bg-info/10 text-info",
  clock_in: "bg-success/10 text-success",
  clock_out: "bg-info/10 text-info",
  generated: "bg-info/10 text-info",
  site_lead_confirmed: "bg-info/10 text-info",
  admin_review: "bg-warning/15 text-warning",
  payroll_approved: "bg-success/10 text-success",
  exported: "bg-success/10 text-success",
  locked: "bg-success/10 text-success",
  rejected: "bg-destructive/10 text-destructive",
};

/** Matches the timesheets UPDATE RLS (has_role([super_admin,admin,payroll])). */
export const TIMESHEET_MANAGER_ROLES = ["super_admin", "admin", "payroll"] as const;

/** Can manually create + amend timesheets (via SECURITY DEFINER RPCs — the
 *  RPC enforces the same list). Schedulers get entry/correction powers but
 *  NOT approval/export/lock, which stay with TIMESHEET_MANAGER_ROLES. */
export const TIMESHEET_EDITOR_ROLES = [
  "super_admin",
  "admin",
  "payroll",
  "scheduler",
] as const;

/** Statuses an admin/payroll can still act on (not finalised). */
export const TIMESHEET_FINAL_STATUSES: TimesheetStatus[] = ["exported", "locked"];

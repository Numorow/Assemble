import { awstDayKey, awstDayOfWeek } from "@/lib/time/awst";
import { MAX_DAILY_HOURS } from "@/lib/constants/shifts";
import type {
  ScheduleShift,
  ScheduleEmployee,
  AvailabilityRow,
  PublicHoliday,
} from "@/lib/queries/schedule";

export type ShiftDraft = {
  id?: string;
  employeeId: string | null;
  classificationId: string | null;
  startIso: string;
  endIso: string;
  confirmStatus?: string;
};

export type WarningCtx = {
  shifts: ScheduleShift[];
  employees: ScheduleEmployee[];
  availability: AvailabilityRow[];
  holidays: PublicHoliday[];
};

export type ShiftWarning = {
  code: string;
  severity: "block" | "warn" | "info";
  message: string;
};

const overlaps = (aS: string, aE: string, bS: string, bE: string) =>
  aS < bE && bS < aE;
const hours = (s: string, e: string) =>
  (new Date(e).getTime() - new Date(s).getTime()) / 3_600_000;

/**
 * Pure conflict/smart-warning engine (brief §16.8) over already-loaded data —
 * runs in the create/edit dialog and to flag chips. Implements only checks the
 * data supports; unavailability lights up once availability data exists, and
 * the licence/ticket check is intentionally omitted (no classification→skill
 * requirement mapping exists yet — better silent than fabricated).
 */
export function computeWarnings(d: ShiftDraft, ctx: WarningCtx): ShiftWarning[] {
  const out: ShiftWarning[] = [];

  if (new Date(d.startIso) >= new Date(d.endIso)) {
    out.push({ code: "time", severity: "block", message: "End must be after start." });
  }

  const dow = awstDayOfWeek(d.startIso);
  if (dow === 0 || dow === 6) {
    out.push({ code: "weekend", severity: "info", message: "Weekend shift." });
  }

  const dk = awstDayKey(d.startIso);
  const holiday = ctx.holidays.find((h) => h.holiday_date === dk);
  if (holiday) {
    out.push({
      code: "holiday",
      severity: "warn",
      message: `Public holiday: ${holiday.name}.`,
    });
  }

  if (d.confirmStatus === "declined") {
    out.push({
      code: "declined",
      severity: "warn",
      message: "This shift was previously declined.",
    });
  }

  if (d.employeeId) {
    const emp = ctx.employees.find((e) => e.id === d.employeeId);
    if (emp) {
      if (emp.status !== "active") {
        out.push({
          code: "inactive",
          severity: "warn",
          message: `Employee is ${emp.status}.`,
        });
      }
      if (!emp.onboarding_complete) {
        out.push({
          code: "onboarding",
          severity: "warn",
          message: "Onboarding incomplete.",
        });
      }
    }

    const others = ctx.shifts.filter(
      (s) =>
        s.assigned_employee_id === d.employeeId &&
        s.id !== d.id &&
        s.confirm_status !== "cancelled",
    );

    if (others.some((s) => overlaps(d.startIso, d.endIso, s.start_at, s.end_at))) {
      out.push({
        code: "overlap",
        severity: "block",
        message: "Overlaps another shift for this employee.",
      });
    }

    const dayHours =
      others
        .filter((s) => awstDayKey(s.start_at) === dk)
        .reduce((a, s) => a + hours(s.start_at, s.end_at), 0) +
      hours(d.startIso, d.endIso);
    if (dayHours > MAX_DAILY_HOURS) {
      out.push({
        code: "fatigue",
        severity: "warn",
        message: `Over ${MAX_DAILY_HOURS}h scheduled that day (${dayHours.toFixed(1)}h).`,
      });
    }

    if (
      ctx.availability.some(
        (a) =>
          a.employee_id === d.employeeId &&
          (a.kind === "unavailable" || a.kind === "leave") &&
          overlaps(d.startIso, d.endIso, a.start_at, a.end_at),
      )
    ) {
      out.push({
        code: "unavailable",
        severity: "warn",
        message: "Employee marked unavailable.",
      });
    }
  }

  return out;
}

export function worstSeverity(
  warnings: ShiftWarning[],
): "block" | "warn" | "info" | null {
  if (warnings.some((w) => w.severity === "block")) return "block";
  if (warnings.some((w) => w.severity === "warn")) return "warn";
  if (warnings.some((w) => w.severity === "info")) return "info";
  return null;
}

"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { classifyPeriod } from "@/lib/payroll/engine";
import {
  TIMESHEET_MANAGER_ROLES,
  TIMESHEET_FINAL_STATUSES,
  type TimesheetStatus,
} from "@/lib/constants/timesheets";
import { UNLOCK_ROLES } from "@/lib/constants/shifts";

type Result<T = unknown> = { ok?: boolean; error?: string } & T;

function friendly(error: { code?: string; message: string }): string {
  if (error.code === "42501") return error.message || "You don't have access to do that.";
  return error.message;
}

async function requireManager() {
  const u = await getSessionUser();
  if (!u || !u.roles.some((r) => (TIMESHEET_MANAGER_ROLES as readonly string[]).includes(r)))
    return null;
  return u;
}

function canLock(roles: string[]): boolean {
  return roles.some((r) => (UNLOCK_ROLES as readonly string[]).includes(r));
}

function revalidate() {
  revalidatePath("/admin/timesheets");
  revalidatePath("/admin/payroll");
}

type RecalcRow = {
  id: string;
  employee_id: string | null;
  worked_minutes: number;
  ordinary_minutes: number;
  overtime_minutes: number;
  saturday_minutes: number;
  sunday_minutes: number;
  public_holiday_minutes: number;
  toil_minutes: number;
  shift: { start_at: string } | null;
};

/** Re-run the pay engine over a period and write the bucket columns. */
export async function recalculatePayPeriod(
  periodId: string,
): Promise<Result<{ count?: number }>> {
  const user = await requireManager();
  if (!user) return { error: "Not authorised" };
  const supabase = await createClient();

  const { data: period } = await supabase
    .from("pay_periods")
    .select("start_date, end_date")
    .eq("id", periodId)
    .maybeSingle();
  if (!period) return { error: "Pay period not found" };

  const { data: holRows } = await supabase
    .from("public_holidays")
    .select("holiday_date")
    .gte("holiday_date", period.start_date)
    .lte("holiday_date", period.end_date);
  const holidays = new Set((holRows ?? []).map((h) => h.holiday_date as string));

  const { data } = await supabase
    .from("timesheets")
    .select(
      "id, employee_id, worked_minutes, ordinary_minutes, overtime_minutes, saturday_minutes, sunday_minutes, public_holiday_minutes, toil_minutes, shift:shifts!timesheets_shift_id_fkey(start_at)",
    )
    .eq("pay_period_id", periodId)
    .not("status", "in", "(locked,exported)");
  const rows = (data ?? []) as unknown as RecalcRow[];
  if (rows.length === 0) return { ok: true, count: 0 };

  // group by employee (fortnightly OT is per-employee)
  const byEmp = new Map<string, RecalcRow[]>();
  for (const r of rows) {
    const key = r.employee_id ?? "_none";
    const arr = byEmp.get(key);
    if (arr) arr.push(r);
    else byEmp.set(key, [r]);
  }

  const updates: Promise<unknown>[] = [];
  for (const empRows of Array.from(byEmp.values())) {
    const results = classifyPeriod(
      empRows.map((r) => ({
        id: r.id,
        shiftStartIso: r.shift?.start_at ?? "1970-01-01T00:00:00Z",
        workedMinutes: r.worked_minutes ?? 0,
      })),
      holidays,
    );
    const resById = new Map(results.map((x) => [x.id, x]));
    for (const r of empRows) {
      const c = resById.get(r.id)!;
      const unchanged =
        r.ordinary_minutes === c.ordinary &&
        r.overtime_minutes === c.overtime &&
        r.saturday_minutes === c.saturday &&
        r.sunday_minutes === c.sunday &&
        r.public_holiday_minutes === c.public_holiday &&
        r.toil_minutes === c.toil;
      if (unchanged) continue;
      updates.push(
        Promise.resolve(
          supabase
            .from("timesheets")
            .update({
              ordinary_minutes: c.ordinary,
              overtime_minutes: c.overtime,
              saturday_minutes: c.saturday,
              sunday_minutes: c.sunday,
              public_holiday_minutes: c.public_holiday,
              toil_minutes: c.toil,
            })
            .eq("id", r.id),
        ),
      );
    }
  }
  await Promise.all(updates);
  revalidate();
  return { ok: true, count: updates.length };
}

export async function approveTimesheets(
  ids: string[],
): Promise<Result<{ count?: number }>> {
  const user = await requireManager();
  if (!user) return { error: "Not authorised" };
  if (!ids.length) return { error: "No timesheets selected" };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("timesheets")
    .update(
      { status: "payroll_approved", approved_at: new Date().toISOString(), approved_by: user.id },
      { count: "exact" },
    )
    .in("id", ids)
    .not("status", "in", "(locked,exported)");
  if (error) return { error: error.message };
  revalidate();
  return { ok: true, count: count ?? 0 };
}

export async function rejectTimesheet(id: string, reason: string): Promise<Result> {
  const user = await requireManager();
  if (!user) return { error: "Not authorised" };
  if (!reason.trim()) return { error: "A reason is required" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("timesheets")
    .update({ status: "rejected", edit_reason: reason.trim() })
    .eq("id", id)
    .not("status", "in", "(locked,exported)");
  if (error) return { error: error.message };
  revalidate();
  return { ok: true };
}

export async function adjustTimesheet(
  id: string,
  input: { workedMinutes?: number; breakMinutes?: number; reason: string },
): Promise<Result> {
  const user = await requireManager();
  if (!user) return { error: "Not authorised" };
  if (!input.reason?.trim()) return { error: "A reason is required for adjustments" };
  const supabase = await createClient();
  const { data: ts } = await supabase
    .from("timesheets")
    .select("pay_period_id, status")
    .eq("id", id)
    .maybeSingle();
  if (!ts) return { error: "Timesheet not found" };
  if (TIMESHEET_FINAL_STATUSES.includes(ts.status as TimesheetStatus))
    return { error: "Timesheet is locked" };

  const patch: { edit_reason: string; worked_minutes?: number; break_minutes?: number } = {
    edit_reason: input.reason.trim(),
  };
  if (input.workedMinutes != null) patch.worked_minutes = Math.max(0, Math.round(input.workedMinutes));
  if (input.breakMinutes != null) patch.break_minutes = Math.max(0, Math.round(input.breakMinutes));
  const { error } = await supabase.from("timesheets").update(patch).eq("id", id);
  if (error) return { error: error.message };

  if (ts.pay_period_id) await recalculatePayPeriod(ts.pay_period_id);
  revalidate();
  return { ok: true };
}

/** Site-lead (or admin) confirmation — goes through the SECURITY DEFINER RPC. */
export async function confirmTimesheet(id: string): Promise<Result> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("confirm_timesheet", { p_timesheet_id: id });
  if (error) return { error: friendly(error) };
  revalidate();
  return { ok: true };
}

/** Mark approved timesheets exported + locked, and lock the period. */
export async function exportAndLockPeriod(
  periodId: string,
): Promise<Result<{ count?: number }>> {
  const user = await requireManager();
  if (!user) return { error: "Not authorised" };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("timesheets")
    .update({ exported_at: new Date().toISOString(), status: "locked" }, { count: "exact" })
    .eq("pay_period_id", periodId)
    .eq("status", "payroll_approved");
  if (error) return { error: error.message };
  await supabase.from("pay_periods").update({ status: "locked" }).eq("id", periodId);
  revalidate();
  return { ok: true, count: count ?? 0 };
}

export async function unlockPeriod(periodId: string): Promise<Result> {
  const user = await getSessionUser();
  if (!user || !canLock(user.roles)) return { error: "Only admins can unlock a period" };
  const supabase = await createClient();
  await supabase
    .from("timesheets")
    .update({ status: "payroll_approved", exported_at: null })
    .eq("pay_period_id", periodId)
    .eq("status", "locked");
  await supabase.from("pay_periods").update({ status: "open" }).eq("id", periodId);
  revalidate();
  return { ok: true };
}

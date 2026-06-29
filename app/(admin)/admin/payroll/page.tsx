import { Banknote, AlertTriangle } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import {
  listPayPeriods,
  listTimesheetsForPeriod,
  listMissingClockOuts,
} from "@/lib/queries/timesheets";
import {
  TIMESHEET_MANAGER_ROLES,
  TIMESHEET_STATUS_LABELS,
  type TimesheetStatus,
} from "@/lib/constants/timesheets";
import { UNLOCK_ROLES } from "@/lib/constants/shifts";
import { minutesToHm } from "@/lib/time/duration";
import { formatAwstDate } from "@/lib/time/awst";
import { Card, CardContent } from "@/components/ui/card";
import { PeriodSelector } from "@/components/admin/timesheets/period-selector";
import { RecalcButton } from "@/components/admin/timesheets/recalc-button";
import { ExportMenu } from "@/components/admin/timesheets/export-menu";
import { LockButton } from "@/components/admin/timesheets/lock-button";

export const metadata = { title: "Payroll" };

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  );
}

export default async function PayrollPage({
  searchParams,
}: {
  searchParams: { period?: string };
}) {
  const user = await getSessionUser();
  const canManage =
    !!user &&
    user.roles.some((r) => (TIMESHEET_MANAGER_ROLES as readonly string[]).includes(r));
  const canLock =
    !!user && user.roles.some((r) => (UNLOCK_ROLES as readonly string[]).includes(r));

  const periods = await listPayPeriods();
  const current = periods.find((p) => p.id === searchParams.period) ?? periods[0] ?? null;
  const [timesheets, missing] = current
    ? await Promise.all([listTimesheetsForPeriod(current.id), listMissingClockOuts()])
    : [[], []];

  const totals = timesheets.reduce(
    (a, t) => ({
      worked: a.worked + t.worked_minutes,
      ordinary: a.ordinary + t.ordinary_minutes,
      overtime: a.overtime + t.overtime_minutes,
      weekend: a.weekend + t.saturday_minutes + t.sunday_minutes,
      ph: a.ph + t.public_holiday_minutes,
    }),
    { worked: 0, ordinary: 0, overtime: 0, weekend: 0, ph: 0 },
  );
  const statusCounts = timesheets.reduce<Record<string, number>>((a, t) => {
    a[t.status] = (a[t.status] ?? 0) + 1;
    return a;
  }, {});
  const approved = timesheets.filter(
    (t) => t.status === "payroll_approved" || t.status === "exported" || t.status === "locked",
  ).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Payroll</h1>
          <p className="text-sm text-muted-foreground">
            Fortnightly pay periods, hour totals and payroll-ready exports.
          </p>
        </div>
        {current && (
          <div className="flex flex-wrap items-center gap-2">
            <PeriodSelector periods={periods} current={current.id} basePath="/admin/payroll" />
            {canManage && current.status !== "locked" && <RecalcButton periodId={current.id} />}
            <ExportMenu periodId={current.id} />
            {canManage && <LockButton periodId={current.id} locked={current.status === "locked"} canLock={canLock} />}
          </div>
        )}
      </div>

      {!current ? (
        <div className="flex min-h-[40vh] flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 p-8 text-center">
          <Banknote className="h-7 w-7 text-muted-foreground" />
          <p className="mt-3 max-w-sm text-sm text-muted-foreground">
            No pay periods yet. They&apos;re created automatically when crew clock out of shifts.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            <Stat label="Total worked" value={minutesToHm(totals.worked)} />
            <Stat label="Ordinary" value={minutesToHm(totals.ordinary)} />
            <Stat label="Overtime" value={minutesToHm(totals.overtime)} />
            <Stat label="Weekend" value={minutesToHm(totals.weekend)} />
            <Stat label="Public holiday" value={minutesToHm(totals.ph)} />
            <Stat label="Approved" value={`${approved}/${timesheets.length}`} />
          </div>

          <Card>
            <CardContent className="flex flex-wrap gap-x-6 gap-y-2 p-4">
              <p className="text-sm font-semibold">Status</p>
              {Object.keys(statusCounts).length === 0 && (
                <span className="text-sm text-muted-foreground">No timesheets in this period.</span>
              )}
              {Object.entries(statusCounts).map(([s, n]) => (
                <span key={s} className="text-sm text-muted-foreground">
                  {TIMESHEET_STATUS_LABELS[s as TimesheetStatus]}:{" "}
                  <span className="font-medium text-foreground">{n}</span>
                </span>
              ))}
            </CardContent>
          </Card>

          {missing.length > 0 && (
            <Card className="border-warning/40">
              <CardContent className="p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-warning">
                  <AlertTriangle className="h-4 w-4" /> Missing clock-outs ({missing.length})
                </p>
                <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                  {missing.slice(0, 10).map((m) => (
                    <li key={m.shift_id}>
                      {(m.employee?.profile?.preferred_name ||
                        m.employee?.profile?.full_name) ?? "Crew"}{" "}
                      · {m.event?.name ?? "Event"} ·{" "}
                      {m.shift ? formatAwstDate(m.shift.start_at) : ""}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-muted-foreground">
                  Fix the actual times via Adjust on the Timesheets screen.
                </p>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

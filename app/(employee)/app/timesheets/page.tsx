import { Clock } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { listMyTimesheets } from "@/lib/queries/employee";
import {
  TIMESHEET_STATUS_LABELS,
  TIMESHEET_STATUS_STYLES,
  type TimesheetStatus,
} from "@/lib/constants/timesheets";
import { formatAwstDate, formatAwstTime } from "@/lib/time/awst";
import { minutesToHm } from "@/lib/time/duration";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";

export const metadata = { title: "Timesheets" };

const APPROVED: TimesheetStatus[] = ["payroll_approved", "exported", "locked"];

export default async function EmployeeTimesheetsPage() {
  const user = await getSessionUser();

  if (!user?.employeeId) {
    return (
      <div className="py-3">
        <h1 className="text-xl font-bold tracking-tight">Your timesheets</h1>
        <Empty text="Your crew profile isn't linked yet — timesheets appear after your first clocked shift." />
      </div>
    );
  }

  const timesheets = await listMyTimesheets(user.employeeId);
  const approvedMins = timesheets
    .filter((t) => APPROVED.includes(t.status))
    .reduce((sum, t) => sum + t.worked_minutes, 0);

  return (
    <div className="space-y-4 py-3">
      <h1 className="text-xl font-bold tracking-tight">Your timesheets</h1>

      {timesheets.length === 0 ? (
        <Empty text="No timesheets yet. Once you clock out of a shift, your hours show up here for approval and pay." />
      ) : (
        <>
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-sm text-muted-foreground">Approved hours</p>
                <p className="text-2xl font-bold tabular-nums">
                  {minutesToHm(approvedMins)}
                </p>
              </div>
              <Clock className="h-8 w-8 text-muted-foreground/40" />
            </CardContent>
          </Card>

          <div className="space-y-2">
            {timesheets.map((t) => (
              <Card key={t.id}>
                <CardContent className="p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">
                      {t.event?.name ?? "Shift"}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium",
                        TIMESHEET_STATUS_STYLES[t.status],
                      )}
                    >
                      {TIMESHEET_STATUS_LABELS[t.status]}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {t.shift
                        ? `${formatAwstDate(t.shift.start_at)} · ${formatAwstTime(t.shift.start_at)}–${formatAwstTime(t.shift.end_at)}`
                        : "—"}
                    </span>
                    <span className="font-medium text-foreground">
                      {minutesToHm(t.worked_minutes)}
                    </span>
                  </div>
                  {(t.overtime_minutes > 0 ||
                    t.saturday_minutes > 0 ||
                    t.sunday_minutes > 0 ||
                    t.public_holiday_minutes > 0) && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {t.overtime_minutes > 0 && (
                        <Pill label={`OT ${minutesToHm(t.overtime_minutes)}`} />
                      )}
                      {t.saturday_minutes > 0 && (
                        <Pill label={`Sat ${minutesToHm(t.saturday_minutes)}`} />
                      )}
                      {t.sunday_minutes > 0 && (
                        <Pill label={`Sun ${minutesToHm(t.sunday_minutes)}`} />
                      )}
                      {t.public_holiday_minutes > 0 && (
                        <Pill label={`PH ${minutesToHm(t.public_holiday_minutes)}`} />
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Pill({ label }: { label: string }) {
  return (
    <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
      {label}
    </span>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 p-8 text-center">
      <Clock className="h-6 w-6 text-muted-foreground" />
      <p className="mt-2 max-w-xs text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

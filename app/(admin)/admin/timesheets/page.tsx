import { Clock } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { listPayPeriods, listTimesheetsForPeriod } from "@/lib/queries/timesheets";
import { listScheduleEmployees, listScheduleEvents } from "@/lib/queries/schedule";
import {
  TIMESHEET_MANAGER_ROLES,
  TIMESHEET_EDITOR_ROLES,
} from "@/lib/constants/timesheets";
import { PeriodSelector } from "@/components/admin/timesheets/period-selector";
import { RecalcButton } from "@/components/admin/timesheets/recalc-button";
import { TimesheetsTable } from "@/components/admin/timesheets/timesheets-table";

export const metadata = { title: "Timesheets" };

export default async function AdminTimesheetsPage({
  searchParams,
}: {
  searchParams: { period?: string };
}) {
  const user = await getSessionUser();
  const periods = await listPayPeriods();
  const canManage =
    !!user &&
    user.roles.some((r) => (TIMESHEET_MANAGER_ROLES as readonly string[]).includes(r));
  const canEdit =
    !!user &&
    user.roles.some((r) => (TIMESHEET_EDITOR_ROLES as readonly string[]).includes(r));

  const current = periods.find((p) => p.id === searchParams.period) ?? periods[0] ?? null;
  const [timesheets, employees, events] = await Promise.all([
    current ? listTimesheetsForPeriod(current.id) : Promise.resolve([]),
    canEdit ? listScheduleEmployees() : Promise.resolve([]),
    canEdit ? listScheduleEvents() : Promise.resolve([]),
  ]);
  const locked = current?.status === "locked";

  const crewOptions = employees.map((e) => ({
    id: e.id,
    name: e.profile?.preferred_name || e.profile?.full_name || "Unnamed",
  }));
  const eventOptions = events.map((e) => ({ id: e.id, name: e.name }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Timesheets</h1>
          <p className="text-sm text-muted-foreground">
            Review, confirm and approve crew hours by pay period.
          </p>
        </div>
        {current && (
          <div className="flex items-center gap-2">
            <PeriodSelector periods={periods} current={current.id} basePath="/admin/timesheets" />
            {canManage && !locked && <RecalcButton periodId={current.id} />}
          </div>
        )}
      </div>

      {!current ? (
        <div className="space-y-4">
          <div className="flex min-h-[50vh] flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 p-8 text-center">
            <Clock className="h-7 w-7 text-muted-foreground" />
            <p className="mt-3 max-w-sm text-sm text-muted-foreground">
              No timesheets yet. They&apos;re generated automatically when crew clock out of
              their shifts — or add one manually below.
            </p>
          </div>
          {canEdit && (
            <TimesheetsTable
              timesheets={[]}
              canManage={canManage}
              canEdit={canEdit}
              locked={false}
              employees={crewOptions}
              events={eventOptions}
            />
          )}
        </div>
      ) : (
        <TimesheetsTable
          timesheets={timesheets}
          canManage={canManage}
          canEdit={canEdit}
          locked={locked}
          employees={crewOptions}
          events={eventOptions}
        />
      )}
    </div>
  );
}

import { getSessionUser } from "@/lib/auth";
import {
  listShiftsInRange,
  listScheduleEmployees,
  listScheduleEvents,
  listAvailabilityInRange,
  listPublicHolidaysInRange,
} from "@/lib/queries/schedule";
import { listClassifications } from "@/lib/queries/employees";
import { listRoleRates } from "@/lib/queries/settings";
import {
  SCHEDULE_MANAGER_ROLES,
  UNLOCK_ROLES,
  SCHEDULE_VIEWS,
  type ScheduleView,
} from "@/lib/constants/shifts";
import { awstDateTimeToUtc, awstDayKey } from "@/lib/time/awst";
import { ScheduleBoard } from "@/components/admin/schedule/schedule-board";

export const metadata = { title: "Schedule" };

function nextMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(Date.UTC(y, m, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: { view?: string; month?: string; eventId?: string };
}) {
  const view: ScheduleView = SCHEDULE_VIEWS.includes(
    searchParams.view as ScheduleView,
  )
    ? (searchParams.view as ScheduleView)
    : "month";

  const monthKey = /^\d{4}-\d{2}$/.test(searchParams.month ?? "")
    ? searchParams.month!
    : awstDayKey(new Date().toISOString()).slice(0, 7);

  const eventId = searchParams.eventId || undefined;

  // The year view spans the whole calendar year in one viewport; every other
  // view stays scoped to the single month.
  const isYear = view === "year";
  const year = Number(monthKey.slice(0, 4));
  const startKey = isYear ? `${year}-01` : monthKey;
  const endKey = isYear ? `${year + 1}-01` : nextMonthKey(monthKey);
  const startUtc = awstDateTimeToUtc(`${startKey}-01`, 0, 0);
  const endUtc = awstDateTimeToUtc(`${endKey}-01`, 0, 0);

  const [shifts, employees, events, classifications, availability, holidays, user, roleRates] =
    await Promise.all([
      listShiftsInRange(startUtc, endUtc, { eventId }),
      listScheduleEmployees(),
      listScheduleEvents(),
      listClassifications(),
      listAvailabilityInRange(startUtc, endUtc),
      listPublicHolidaysInRange(`${startKey}-01`, `${endKey}-01`),
      getSessionUser(),
      // Only the year view shows revenue — skip the extra query otherwise.
      isYear ? listRoleRates() : Promise.resolve({}),
    ]);

  const roles = user?.roles ?? [];
  const canManage = roles.some((r) =>
    (SCHEDULE_MANAGER_ROLES as readonly string[]).includes(r),
  );
  const canUnlock = roles.some((r) =>
    (UNLOCK_ROLES as readonly string[]).includes(r),
  );

  return (
    <ScheduleBoard
      view={view}
      monthKey={monthKey}
      eventId={eventId}
      shifts={shifts}
      employees={employees}
      events={events}
      classifications={classifications}
      availability={availability}
      holidays={holidays}
      roleRates={roleRates}
      canManage={canManage}
      canUnlock={canUnlock}
    />
  );
}

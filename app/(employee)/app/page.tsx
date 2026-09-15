import Link from "next/link";
import {
  CalendarDays,
  FileText,
  IdCard,
  MessageSquare,
  ChevronRight,
  UserCog,
} from "lucide-react";
import { getSessionUser, displayName } from "@/lib/auth";
import {
  listMyShifts,
  listMyAvailability,
  listMyDocuments,
  listMyLicences,
  listClockableEvents,
  getMyEmployee,
} from "@/lib/queries/employee";
import { listMyRooms } from "@/lib/queries/chat";
import { listHitlists } from "@/lib/queries/hitlists";
import {
  isPastShift,
  isSameAwstDay,
  isClockable,
  isActionableConfirm,
} from "@/lib/scheduling/shift-view";
import { formatAwstTime } from "@/lib/time/awst";
import { Card, CardContent } from "@/components/ui/card";
import {
  ConfirmBadge,
  ClockBadge,
} from "@/components/admin/schedule/shift-status-badges";
import { ShiftCard } from "@/components/employee/shift-card";
import { InstallReminder } from "@/components/employee/install-reminder";
import { ShiftResponse } from "@/components/employee/shift-response";
import { ClockControls } from "@/components/employee/clock-controls";
import { UnscheduledClockIn } from "@/components/employee/unscheduled-clock-in";
import { HitlistCard } from "@/components/hitlists/hitlist-card";

export const metadata = { title: "Home" };

export default async function EmployeeHomePage() {
  const user = await getSessionUser();
  const name = user ? displayName(user) : "there";

  if (!user?.employeeId) {
    return (
      <div className="space-y-4 py-3">
        <h1 className="text-xl font-bold tracking-tight">Hi, {name}</h1>
        <Card>
          <CardContent className="p-4 text-sm text-muted-foreground">
            Your crew profile isn&apos;t linked yet — an admin will finish your
            onboarding. Once that&apos;s done, your shifts, clock-in and roster
            will appear here.
          </CardContent>
        </Card>
      </div>
    );
  }

  const nowIso = new Date().toISOString();
  const [all, rooms, availability, documents, licences, clockableEvents, employee, hitlists] =
    await Promise.all([
      listMyShifts(user.employeeId),
      listMyRooms(user.id),
      listMyAvailability(user.employeeId),
      listMyDocuments(user.employeeId),
      listMyLicences(user.employeeId),
      listClockableEvents(),
      getMyEmployee(user.employeeId),
      listHitlists({ status: "open" }),
    ]);

  const upcoming = all.filter((s) => !isPastShift(s, nowIso));
  // Today includes anything still running (clocked in / on break) plus
  // unscheduled shifts already worked today, so the clocked-out summary
  // doesn't vanish the moment an unscheduled end_at snaps to the clock-out.
  const today = all.filter(
    (s) =>
      isSameAwstDay(s.start_at, nowIso) &&
      (!isPastShift(s, nowIso) ||
        s.clock_status === "clocked_in" ||
        s.clock_status === "on_break" ||
        (s.is_unscheduled && s.clock_status === "clocked_out")),
  );
  const hasActiveClock = all.some(
    (s) => s.clock_status === "clocked_in" || s.clock_status === "on_break",
  );
  const todayIds = new Set(today.map((s) => s.id));
  const pending = upcoming.filter(
    (s) => isActionableConfirm(s.confirm_status) && !todayIds.has(s.id),
  );
  const pendingIds = new Set(pending.map((s) => s.id));
  const laterUpcoming = upcoming
    .filter((s) => !todayIds.has(s.id) && !pendingIds.has(s.id))
    .slice(0, 3);

  const unreadRooms = rooms.filter((r) => r.hasUnread).length;
  // Onboarding nudges — muted once an admin marks onboarding complete.
  const onboarding = !employee?.onboarding_complete;
  const needsEmergency =
    onboarding &&
    (!employee?.emergency_contact_name || !employee?.emergency_contact_phone);
  const needsAvailability = onboarding && availability.length === 0;
  const needsDocuments = onboarding && documents.length === 0;
  const needsLicences = onboarding && licences.length === 0;

  return (
    <div className="space-y-4 py-3">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Hi, {name}</h1>
        <p className="text-sm text-muted-foreground">Here&apos;s your day.</p>
      </div>

      {/* Today */}
      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Today&apos;s shift</h2>
        {today.length === 0 ? (
          <Card>
            <CardContent className="space-y-3 p-4 text-center text-sm text-muted-foreground">
              <p>No shift scheduled today.</p>
              <UnscheduledClockIn events={clockableEvents} />
            </CardContent>
          </Card>
        ) : (
          <>
            {today.map((s) => (
              <Card key={s.id}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/app/roster/${s.id}`}
                        className="truncate font-semibold hover:underline"
                      >
                        {s.event?.name ??
                          (s.is_unscheduled ? "Unscheduled work" : "Shift")}
                      </Link>
                      <p className="text-sm text-muted-foreground">
                        {formatAwstTime(s.start_at)} – {formatAwstTime(s.end_at)}
                        {s.classification ? ` · ${s.classification.name}` : ""}
                        {s.is_unscheduled ? " · Unscheduled" : ""}
                      </p>
                    </div>
                    <ClockBadge status={s.clock_status} />
                  </div>

                  {isActionableConfirm(s.confirm_status) ? (
                    <ShiftResponse shiftId={s.id} status={s.confirm_status} />
                  ) : isClockable(s, nowIso) && s.confirm_status !== "declined" ? (
                    <ClockControls
                      shiftId={s.id}
                      clockStatus={s.clock_status}
                      entry={s.clock_entry}
                    />
                  ) : (
                    <ConfirmBadge status={s.confirm_status} />
                  )}
                </CardContent>
              </Card>
            ))}
            {!hasActiveClock && <UnscheduledClockIn events={clockableEvents} />}
          </>
        )}
      </section>

      {/* Pending responses */}
      {pending.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">
            Needs your response ({pending.length})
          </h2>
          {pending.map((s) => (
            <ShiftCard
              key={s.id}
              shift={s}
              footer={<ShiftResponse shiftId={s.id} status={s.confirm_status} size="sm" />}
            />
          ))}
        </section>
      )}

      {/* Hitlists — open lists for the jobs this person is on */}
      {hitlists.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Hitlist</h2>
            <Link href="/app/hitlists" className="text-xs text-muted-foreground hover:text-foreground">
              View all
            </Link>
          </div>
          {hitlists.slice(0, 3).map((h) => (
            <HitlistCard key={h.id} hitlist={h} surface="employee" />
          ))}
        </section>
      )}

      {/* Upcoming */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Upcoming shifts</h2>
          <Link href="/app/roster" className="text-xs text-muted-foreground hover:text-foreground">
            View all
          </Link>
        </div>
        {laterUpcoming.length === 0 ? (
          <Card>
            <CardContent className="p-4 text-sm text-muted-foreground">
              Nothing else on the horizon yet.
            </CardContent>
          </Card>
        ) : (
          laterUpcoming.map((s) => <ShiftCard key={s.id} shift={s} />)
        )}
      </section>

      {/* Messages */}
      <Link href="/app/chat" className="block">
        <Card className="transition-colors hover:bg-muted/50">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-muted">
              <MessageSquare className="h-4 w-4" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium">Messages</p>
              <p className="text-xs text-muted-foreground">
                {unreadRooms > 0
                  ? `${unreadRooms} chat${unreadRooms > 1 ? "s" : ""} with new messages`
                  : "You're all caught up"}
              </p>
            </div>
            {unreadRooms > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
                {unreadRooms}
              </span>
            )}
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </CardContent>
        </Card>
      </Link>

      {/* Reminders — shown while onboarding; the install nudge self-hides once installed. */}
      {onboarding && (
        <section className="space-y-2">
          {needsEmergency && (
            <ReminderLink
              icon={UserCog}
              text="Add your emergency contact"
              href="/app/profile"
            />
          )}
          {needsDocuments && (
            <ReminderLink
              icon={FileText}
              text="Upload your documents"
              href="/app/profile"
            />
          )}
          {needsLicences && (
            <ReminderLink
              icon={IdCard}
              text="Add your licences & tickets"
              href="/app/profile"
            />
          )}
          {needsAvailability && (
            <ReminderLink
              icon={CalendarDays}
              text="Set your availability"
              href="/app/profile"
            />
          )}
          <InstallReminder />
        </section>
      )}
    </div>
  );
}

function ReminderLink({
  icon: Icon,
  text,
  href,
}: {
  icon: React.ComponentType<{ className?: string }>;
  text: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-xl border border-dashed bg-muted/30 p-3 text-sm transition-colors hover:bg-muted/50"
    >
      <Icon className="h-4 w-4 text-muted-foreground" />
      <span className="flex-1">{text}</span>
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </Link>
  );
}

import Link from "next/link";
import { CalendarDays, MessageSquare, ChevronRight, UserCog } from "lucide-react";
import { getSessionUser, displayName } from "@/lib/auth";
import {
  listMyShifts,
  listMyAvailability,
  getMyEmployee,
} from "@/lib/queries/employee";
import { listMyRooms } from "@/lib/queries/chat";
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
import { ShiftResponse } from "@/components/employee/shift-response";
import { ClockControls } from "@/components/employee/clock-controls";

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
  const [all, rooms, availability, employee] = await Promise.all([
    listMyShifts(user.employeeId),
    listMyRooms(user.id),
    listMyAvailability(user.employeeId),
    getMyEmployee(user.employeeId),
  ]);

  const upcoming = all.filter((s) => !isPastShift(s, nowIso));
  const today = upcoming.filter((s) => isSameAwstDay(s.start_at, nowIso));
  const todayIds = new Set(today.map((s) => s.id));
  const pending = upcoming.filter(
    (s) => isActionableConfirm(s.confirm_status) && !todayIds.has(s.id),
  );
  const pendingIds = new Set(pending.map((s) => s.id));
  const laterUpcoming = upcoming
    .filter((s) => !todayIds.has(s.id) && !pendingIds.has(s.id))
    .slice(0, 3);

  const unreadRooms = rooms.filter((r) => r.hasUnread).length;
  const needsEmergency =
    !employee?.emergency_contact_name || !employee?.emergency_contact_phone;
  const needsAvailability = availability.length === 0;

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
            <CardContent className="p-4 text-center text-sm text-muted-foreground">
              No shift scheduled today.
            </CardContent>
          </Card>
        ) : (
          today.map((s) => (
            <Card key={s.id}>
              <CardContent className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/app/roster/${s.id}`}
                      className="truncate font-semibold hover:underline"
                    >
                      {s.event?.name ?? "Shift"}
                    </Link>
                    <p className="text-sm text-muted-foreground">
                      {formatAwstTime(s.start_at)} – {formatAwstTime(s.end_at)}
                      {s.classification ? ` · ${s.classification.name}` : ""}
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
          ))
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

      {/* Reminders */}
      {(needsEmergency || needsAvailability) && (
        <section className="space-y-2">
          {needsEmergency && (
            <ReminderLink
              icon={UserCog}
              text="Add your emergency contact"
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

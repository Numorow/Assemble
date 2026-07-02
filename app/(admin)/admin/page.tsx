import Link from "next/link";
import {
  CalendarClock,
  Clock,
  Bell,
  FileText,
  AlertTriangle,
  Users,
  CalendarRange,
  ChevronRight,
  Banknote,
  type LucideIcon,
} from "lucide-react";
import { getSessionUser, displayName } from "@/lib/auth";
import { getDashboard } from "@/lib/queries/dashboard";
import { listPresenceRoster } from "@/lib/queries/team";
import { PRESENCE_ROLES } from "@/lib/constants/roles";
import { formatAwstTime } from "@/lib/time/awst";
import { minutesToHm } from "@/lib/time/duration";
import { Card, CardContent } from "@/components/ui/card";
import { TeamPresence } from "@/components/admin/team-presence";
import {
  ConfirmBadge,
  ClockBadge,
} from "@/components/admin/schedule/shift-status-badges";

export const metadata = { title: "Dashboard" };

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  href,
  alert,
}: {
  icon: LucideIcon;
  label: string;
  value: number | string;
  hint?: string;
  href: string;
  alert?: boolean;
}) {
  return (
    <Link href={href}>
      <Card className={alert ? "border-warning/50" : undefined}>
        <CardContent className="flex items-start justify-between p-4 transition-colors hover:bg-muted/40">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
            <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">{value}</p>
            {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
          </div>
          <div
            className={`grid h-9 w-9 place-items-center rounded-lg ${
              alert ? "bg-warning/15 text-warning" : "bg-muted text-foreground"
            }`}
          >
            <Icon className="h-4 w-4" />
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

const crew = (s: { employee: { profile: { full_name: string | null; preferred_name: string | null } | null } | null }) =>
  s.employee?.profile?.preferred_name || s.employee?.profile?.full_name || "Unassigned";

export default async function AdminDashboardPage() {
  const [user, d, roster] = await Promise.all([
    getSessionUser(),
    getDashboard(),
    listPresenceRoster(),
  ]);
  const c = d.counts;
  const showPresence = !!user && PRESENCE_ROLES.includes(user.role as (typeof PRESENCE_ROLES)[number]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {user ? `Welcome, ${displayName(user)}` : "Dashboard"}
        </h1>
        <p className="text-sm text-muted-foreground">
          Live snapshot of Kyron&apos;s workforce operations.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={CalendarClock} label="Today's shifts" value={c.todayShifts} hint={`${c.liveEvents} live event${c.liveEvents === 1 ? "" : "s"}`} href="/admin/schedule?view=day" />
        <StatCard icon={Clock} label="Clocked in now" value={c.clockedInNow} hint="On the clock" href="/admin/schedule?view=day" />
        <StatCard icon={Bell} label="Pending responses" value={c.pendingResponses} hint="Awaiting accept/decline" href="/admin/schedule" alert={c.pendingResponses > 0} />
        <StatCard icon={FileText} label="Pending timesheets" value={c.pendingTimesheets} hint="Awaiting approval" href="/admin/timesheets" alert={c.pendingTimesheets > 0} />
      </div>

      {/* Needs attention */}
      {(d.missingClockOuts > 0 || c.unfilledUpcoming > 0 || c.onboardingGaps > 0) && (
        <Card>
          <CardContent className="p-4">
            <h2 className="text-sm font-semibold">Needs attention</h2>
            <div className="mt-3 space-y-1">
              {d.missingClockOuts > 0 && (
                <AttnRow
                  icon={AlertTriangle}
                  text={`${d.missingClockOuts} missing clock-out${d.missingClockOuts === 1 ? "" : "s"}`}
                  href="/admin/payroll"
                  tone="warning"
                />
              )}
              {c.unfilledUpcoming > 0 && (
                <AttnRow
                  icon={CalendarRange}
                  text={`${c.unfilledUpcoming} unfilled upcoming shift${c.unfilledUpcoming === 1 ? "" : "s"}`}
                  href="/admin/schedule?view=unfilled"
                />
              )}
              {c.onboardingGaps > 0 && (
                <AttnRow
                  icon={Users}
                  text={`${c.onboardingGaps} crew with onboarding incomplete${
                    d.onboarding.length ? ` — ${d.onboarding.map((o) => o.name).slice(0, 3).join(", ")}${c.onboardingGaps > 3 ? "…" : ""}` : ""
                  }`}
                  href="/admin/employees"
                />
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Today's shifts */}
        <Card className="lg:col-span-2">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Today&apos;s shifts</h2>
              <Link href="/admin/schedule?view=day" className="text-xs text-muted-foreground hover:text-foreground">
                Open schedule
              </Link>
            </div>
            {d.todayShiftsList.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">No shifts scheduled today.</p>
            ) : (
              <ul className="mt-3 divide-y">
                {d.todayShiftsList.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2">
                    <div className="w-20 shrink-0 text-xs text-muted-foreground sm:w-24">
                      {formatAwstTime(s.start_at)}–{formatAwstTime(s.end_at)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{crew(s)}</p>
                      <p className="truncate text-xs text-muted-foreground">{s.event?.name ?? "—"}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <ConfirmBadge status={s.confirm_status} />
                      <ClockBadge status={s.clock_status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Pay period */}
        <Link href="/admin/payroll" className="block">
          <Card className="h-full transition-colors hover:bg-muted/40">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Current pay period</h2>
                <Banknote className="h-4 w-4 text-muted-foreground" />
              </div>
              {d.payPeriod ? (
                <div className="mt-3">
                  <p className="text-sm text-muted-foreground">{d.payPeriod.label}</p>
                  <p className="mt-1 text-3xl font-bold tabular-nums">
                    {minutesToHm(d.payPeriod.workedMinutes)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {d.payPeriod.approved}/{d.payPeriod.total} timesheets approved
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  No active pay period yet — it opens when crew clock out.
                </p>
              )}
              <span className="mt-3 inline-flex items-center text-xs text-muted-foreground">
                Go to payroll <ChevronRight className="ml-0.5 h-3 w-3" />
              </span>
            </CardContent>
          </Card>
        </Link>
      </div>

      {showPresence && user && (
        <TeamPresence
          roster={roster}
          self={{ user_id: user.id, name: displayName(user), avatar_url: user.avatarUrl }}
        />
      )}
    </div>
  );
}

function AttnRow({
  icon: Icon,
  text,
  href,
  tone,
}: {
  icon: LucideIcon;
  text: string;
  href: string;
  tone?: "warning";
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-muted/50"
    >
      <Icon className={`h-4 w-4 shrink-0 ${tone === "warning" ? "text-warning" : "text-muted-foreground"}`} />
      <span className="flex-1">{text}</span>
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </Link>
  );
}

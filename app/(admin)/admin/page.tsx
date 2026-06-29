import {
  Users,
  CalendarRange,
  CalendarClock,
  Clock,
  type LucideIcon,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser, displayName } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";

export const metadata = { title: "Dashboard" };

async function getStats() {
  const supabase = await createClient();
  const [employees, events, openShifts, pendingTs] = await Promise.all([
    supabase.from("employees").select("*", { count: "exact", head: true }),
    supabase
      .from("events")
      .select("*", { count: "exact", head: true })
      .neq("status", "archived"),
    supabase
      .from("shifts")
      .select("*", { count: "exact", head: true })
      .is("assigned_employee_id", null),
    supabase
      .from("timesheets")
      .select("*", { count: "exact", head: true })
      .in("status", ["generated", "site_lead_confirmed", "admin_review"]),
  ]);

  return {
    employees: employees.count ?? 0,
    events: events.count ?? 0,
    openShifts: openShifts.count ?? 0,
    pendingTs: pendingTs.count ?? 0,
  };
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  hint: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between p-5">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1 text-3xl font-bold tracking-tight">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
        </div>
        <div className="grid h-10 w-10 place-items-center rounded-lg bg-muted">
          <Icon className="h-5 w-5 text-foreground" />
        </div>
      </CardContent>
    </Card>
  );
}

export default async function AdminDashboardPage() {
  const [user, stats] = await Promise.all([getSessionUser(), getStats()]);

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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Users}
          label="Employees"
          value={stats.employees}
          hint="Total crew records"
        />
        <StatCard
          icon={CalendarRange}
          label="Active events"
          value={stats.events}
          hint="Not archived"
        />
        <StatCard
          icon={CalendarClock}
          label="Open shifts"
          value={stats.openShifts}
          hint="Unassigned"
        />
        <StatCard
          icon={Clock}
          label="Pending timesheets"
          value={stats.pendingTs}
          hint="Awaiting approval"
        />
      </div>

      <Card>
        <CardContent className="p-6">
          <h2 className="text-base font-semibold">Foundation ready</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Authentication, role-based routing, the desktop admin console and the
            installable employee app are wired to the live Supabase backend. The
            counts above are read directly from the database through row-level
            security. Feature modules — employees, events, scheduling, chat,
            clock-in/out, timesheets and payroll — come next.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

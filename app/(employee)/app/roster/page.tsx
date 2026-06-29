import { CalendarDays } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { listMyShifts, type EmployeeShift } from "@/lib/queries/employee";
import { isPastShift, isActionableConfirm } from "@/lib/scheduling/shift-view";
import { awstDayKey, formatAwstDate } from "@/lib/time/awst";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ShiftCard } from "@/components/employee/shift-card";
import { ShiftResponse } from "@/components/employee/shift-response";

export const metadata = { title: "Roster" };

function groupByDay(shifts: EmployeeShift[]): [string, EmployeeShift[]][] {
  const map = new Map<string, EmployeeShift[]>();
  for (const s of shifts) {
    const key = awstDayKey(s.start_at);
    const arr = map.get(key);
    if (arr) arr.push(s);
    else map.set(key, [s]);
  }
  return Array.from(map.entries());
}

export default async function RosterPage() {
  const user = await getSessionUser();

  if (!user?.employeeId) {
    return (
      <div className="py-3">
        <h1 className="text-xl font-bold tracking-tight">Your roster</h1>
        <div className="mt-6 rounded-xl border border-dashed bg-muted/30 p-8 text-center text-sm text-muted-foreground">
          Your crew profile isn&apos;t linked yet — an admin will finish your
          onboarding, then your shifts will appear here.
        </div>
      </div>
    );
  }

  const nowIso = new Date().toISOString();
  const all = await listMyShifts(user.employeeId);
  const upcoming = all.filter((s) => !isPastShift(s, nowIso));
  const past = all.filter((s) => isPastShift(s, nowIso)).reverse();
  const pending = upcoming.filter((s) => isActionableConfirm(s.confirm_status));
  const pendingIds = new Set(pending.map((s) => s.id));
  const rest = upcoming.filter((s) => !pendingIds.has(s.id));

  return (
    <div className="space-y-4 py-3">
      <h1 className="text-xl font-bold tracking-tight">Your roster</h1>

      <Tabs defaultValue="upcoming">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="past">Past</TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming" className="space-y-5">
          {!upcoming.length && (
            <EmptyState text="No upcoming shifts yet. You'll be notified when you're rostered." />
          )}

          {pending.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold text-foreground">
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

          {groupByDay(rest).map(([key, shifts]) => (
            <section key={key} className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {formatAwstDate(shifts[0].start_at)}
              </h2>
              {shifts.map((s) => (
                <ShiftCard key={s.id} shift={s} showDate={false} />
              ))}
            </section>
          ))}
        </TabsContent>

        <TabsContent value="past" className="space-y-2">
          {!past.length && <EmptyState text="No past shifts yet." />}
          {past.map((s) => (
            <ShiftCard key={s.id} shift={s} />
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 p-8 text-center">
      <CalendarDays className="h-6 w-6 text-muted-foreground" />
      <p className="mt-2 max-w-xs text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

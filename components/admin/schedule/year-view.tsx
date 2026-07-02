"use client";

import { useMemo } from "react";
import { TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { awstDayKey } from "@/lib/time/awst";
import type { ScheduleShift, PublicHoliday } from "@/lib/queries/schedule";
import { shiftMoney, type RoleRates } from "@/lib/payroll/rates";
import { formatMoney } from "@/lib/format/currency";

const MON = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const DOW = ["S", "M", "T", "W", "T", "F", "S"];
const pad = (n: number) => String(n).padStart(2, "0");

/** Heat shade for a day, by number of (non-cancelled) shifts on it. */
function shade(n: number): string {
  if (!n) return "text-muted-foreground/40";
  if (n <= 2) return "bg-primary/20 text-foreground";
  if (n <= 5) return "bg-primary/40 text-foreground";
  if (n <= 9) return "bg-primary/60 text-primary-foreground";
  return "bg-primary/80 text-primary-foreground";
}

/**
 * Read-only year-at-a-glance: twelve mini-month heatmaps populated from the
 * schedule. Clicking a month opens the editable month grid for that month.
 */
export function YearView({
  year,
  shifts,
  holidays,
  roleRates,
  onOpenMonth,
}: {
  year: number;
  shifts: ScheduleShift[];
  holidays: PublicHoliday[];
  roleRates: Record<string, RoleRates>;
  onOpenMonth: (monthKey: string) => void;
}) {
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of shifts) {
      if (s.confirm_status === "cancelled") continue;
      const k = awstDayKey(s.start_at);
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  }, [shifts]);

  const monthRevenue = useMemo(() => {
    const holidaySet = new Set(holidays.map((h) => h.holiday_date));
    const byMonth = new Map<string, { revenue: number; missingRate: boolean }>();
    for (const s of shifts) {
      if (s.confirm_status === "cancelled") continue;
      const monthKey = awstDayKey(s.start_at).slice(0, 7);
      const rates = s.classification_id ? (roleRates[s.classification_id] ?? null) : null;
      const money = shiftMoney(s.start_at, s.end_at, s.break_minutes, rates, holidaySet);
      const prior = byMonth.get(monthKey);
      byMonth.set(monthKey, {
        revenue: (prior?.revenue ?? 0) + (money.revenue ?? 0),
        missingRate: (prior?.missingRate ?? false) || money.rateMissing,
      });
    }
    return byMonth;
  }, [shifts, holidays, roleRates]);

  return (
    <div>
      <p className="mb-3 text-sm text-muted-foreground">
        Shaded by shifts per day, with projected revenue per month · click a month to
        open and edit it.
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 12 }, (_, i) => {
          const month = i + 1;
          const monthKey = `${year}-${pad(month)}`;
          const dayCount = new Date(Date.UTC(year, month, 0)).getUTCDate();
          const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
          const cells: ({ day: number; n: number } | null)[] = [];
          let total = 0;
          for (let b = 0; b < firstDow; b++) cells.push(null);
          for (let d = 1; d <= dayCount; d++) {
            const n = counts.get(`${monthKey}-${pad(d)}`) ?? 0;
            total += n;
            cells.push({ day: d, n });
          }
          const revenue = monthRevenue.get(monthKey);
          return (
            <button
              key={monthKey}
              type="button"
              onClick={() => onOpenMonth(monthKey)}
              className="rounded-lg border bg-card p-3 text-left transition-colors hover:border-foreground/30"
            >
              <div className="mb-1 flex items-baseline justify-between">
                <span className="text-sm font-semibold">{MON[i]}</span>
                <span className="text-xs text-muted-foreground">
                  {total} shift{total === 1 ? "" : "s"}
                </span>
              </div>
              <div className="mb-2 flex items-center justify-between">
                {revenue && revenue.revenue > 0 ? (
                  <span className="text-sm font-semibold text-foreground">
                    {formatMoney(revenue.revenue)}
                  </span>
                ) : (
                  <span className="text-sm text-muted-foreground/60">—</span>
                )}
                {revenue?.missingRate && (
                  <span
                    className="inline-flex items-center gap-1 text-[10px] font-medium text-warning"
                    title="One or more shifts this month have a role with no charge rate set — revenue shown is partial. Configure it in Settings."
                  >
                    <TriangleAlert className="h-3 w-3" />
                    Rate not set
                  </span>
                )}
              </div>
              <div className="grid grid-cols-7 gap-0.5 text-center text-[9px] leading-none">
                {DOW.map((d, di) => (
                  <div key={di} className="pb-0.5 text-muted-foreground/60">
                    {d}
                  </div>
                ))}
                {cells.map((c, ci) => (
                  <div
                    key={ci}
                    title={
                      c ? `${monthKey}-${pad(c.day)}: ${c.n} shift(s)` : undefined
                    }
                    className={cn(
                      "flex aspect-square items-center justify-center rounded-sm",
                      c ? shade(c.n) : "",
                    )}
                  >
                    {c?.day ?? ""}
                  </div>
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

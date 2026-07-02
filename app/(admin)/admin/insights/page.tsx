import Link from "next/link";
import { redirect } from "next/navigation";
import { TrendingUp, TriangleAlert } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { getInsightsSummary } from "@/lib/queries/insights";
import { awstDayKey } from "@/lib/time/awst";
import { minutesToHm } from "@/lib/time/duration";
import { formatMoney } from "@/lib/format/currency";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MonthNav } from "@/components/admin/insights/month-nav";
import { RoleRevenueChart } from "@/components/admin/insights/role-revenue-chart";

export const metadata = { title: "Insights" };

const INSIGHTS_ROLES = ["super_admin", "admin", "payroll"] as const;

function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
        {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

export default async function InsightsPage({
  searchParams,
}: {
  searchParams: { month?: string };
}) {
  const user = await getSessionUser();
  const canView =
    !!user && user.roles.some((r) => (INSIGHTS_ROLES as readonly string[]).includes(r));
  if (!canView) redirect("/admin");

  const monthKey = /^\d{4}-\d{2}$/.test(searchParams.month ?? "")
    ? searchParams.month!
    : awstDayKey(new Date().toISOString()).slice(0, 7);

  const summary = await getInsightsSummary(monthKey);
  const marginPct = summary.totalRevenue > 0 ? (summary.totalProfit / summary.totalRevenue) * 100 : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Insights</h1>
          <p className="text-sm text-muted-foreground">
            Revenue, cost and margin from scheduled and worked shifts, by role.
          </p>
        </div>
        <MonthNav monthKey={monthKey} />
      </div>

      {summary.shiftsMissingRates > 0 && (
        <Card className="border-warning/40">
          <CardContent className="flex items-center gap-2 p-4 text-sm">
            <TriangleAlert className="h-4 w-4 shrink-0 text-warning" />
            <span>
              {summary.shiftsMissingRates} shift{summary.shiftsMissingRates === 1 ? "" : "s"} this
              month {summary.shiftsMissingRates === 1 ? "has" : "have"} a role with an incomplete
              pay or charge rate — figures below are partial for those shifts.
            </span>
            <Link
              href="/admin/settings"
              className="ml-auto shrink-0 font-medium text-foreground underline underline-offset-2"
            >
              Set rates
            </Link>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        <Stat
          label="Total revenue"
          value={formatMoney(summary.totalRevenue)}
          sub={`${formatMoney(summary.realizedRevenue)} realized · ${formatMoney(summary.scheduledRevenue)} scheduled`}
        />
        <Stat label="Total cost" value={formatMoney(summary.totalCost)} />
        <Stat label="Total profit" value={formatMoney(summary.totalProfit)} />
        <Stat
          label="Profit margin"
          value={marginPct == null ? "—" : `${marginPct.toFixed(1)}%`}
        />
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="mb-3 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold">Revenue vs. cost by role</h2>
          </div>
          <RoleRevenueChart byRole={summary.byRole} />
        </CardContent>
      </Card>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Role</TableHead>
              <TableHead>Hours</TableHead>
              <TableHead>Revenue</TableHead>
              <TableHead>Cost</TableHead>
              <TableHead>Margin</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {summary.byRole.length ? (
              summary.byRole.map((r) => (
                <TableRow key={r.classificationId}>
                  <TableCell className="font-medium">
                    {r.roleName}
                    {r.hasIncompleteRates && (
                      <TriangleAlert
                        className="ml-1.5 inline-block h-3.5 w-3.5 text-warning"
                        aria-label="Rate not set for one or more tiers"
                      />
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {minutesToHm(r.minutes)}
                  </TableCell>
                  <TableCell>{formatMoney(r.revenue)}</TableCell>
                  <TableCell>{formatMoney(r.cost)}</TableCell>
                  <TableCell className="font-medium">{formatMoney(r.margin)}</TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center text-sm text-muted-foreground">
                  No shifts in this month yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

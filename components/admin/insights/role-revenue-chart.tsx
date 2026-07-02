"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatMoney } from "@/lib/format/currency";
import type { RoleBreakdown } from "@/lib/queries/insights";

const chartConfig = {
  revenue: { label: "Revenue", color: "hsl(var(--success))" },
  cost: { label: "Cost", color: "hsl(var(--warning))" },
} satisfies ChartConfig;

export function RoleRevenueChart({ byRole }: { byRole: RoleBreakdown[] }) {
  if (!byRole.length) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        No shifts in this month yet.
      </div>
    );
  }

  return (
    <ChartContainer config={chartConfig} className="h-72 w-full">
      <BarChart accessibilityLayer data={byRole} margin={{ left: 4, right: 4 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="roleName"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          interval={0}
          angle={-20}
          textAnchor="end"
          height={56}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          width={64}
          tickFormatter={(v: number) => formatMoney(v)}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(value, name) => (
                <span>
                  {chartConfig[name as keyof typeof chartConfig]?.label ?? name}:{" "}
                  <span className="font-mono font-medium text-foreground">
                    {formatMoney(Number(value))}
                  </span>
                </span>
              )}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar dataKey="revenue" fill="var(--color-revenue)" radius={4} />
        <Bar dataKey="cost" fill="var(--color-cost)" radius={4} />
      </BarChart>
    </ChartContainer>
  );
}

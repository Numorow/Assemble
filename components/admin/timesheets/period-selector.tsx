"use client";

import { useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { PayPeriod } from "@/lib/queries/timesheets";

export function PeriodSelector({
  periods,
  current,
  basePath,
}: {
  periods: PayPeriod[];
  current: string;
  basePath: string;
}) {
  const router = useRouter();
  if (!periods.length) return null;
  return (
    <Select value={current} onValueChange={(v) => router.push(`${basePath}?period=${v}`)}>
      <SelectTrigger className="w-[230px]">
        <SelectValue placeholder="Pay period" />
      </SelectTrigger>
      <SelectContent>
        {periods.map((p) => (
          <SelectItem key={p.id} value={p.id}>
            {p.label ?? `${p.start_date} – ${p.end_date}`}
            {p.status === "locked" ? " · locked" : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

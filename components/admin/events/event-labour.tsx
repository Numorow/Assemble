import { minutesToHm } from "@/lib/time/duration";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { EventLabour } from "@/lib/queries/timesheets";

function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "warn";
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className={cn("mt-1 text-2xl font-bold tabular-nums", tone === "warn" && "text-warning")}>
          {value}
        </p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

export function EventLabourSummary({
  scheduledMinutes,
  labour,
}: {
  scheduledMinutes: number;
  labour: EventLabour;
}) {
  const variance = labour.actualMinutes - scheduledMinutes;
  const buckets: [string, number][] = [
    ["Ordinary", labour.ordinary],
    ["Overtime", labour.overtime],
    ["Saturday", labour.saturday],
    ["Sunday", labour.sunday],
    ["Public holiday", labour.publicHoliday],
  ].filter(([, v]) => (v as number) > 0) as [string, number][];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Scheduled" value={minutesToHm(scheduledMinutes)} />
        <Stat label="Actual" value={minutesToHm(labour.actualMinutes)} />
        <Stat
          label="Variance"
          value={`${variance >= 0 ? "+" : "−"}${minutesToHm(Math.abs(variance))}`}
          tone={Math.abs(variance) >= 60 ? "warn" : undefined}
        />
        <Stat
          label="Timesheets"
          value={`${labour.approvedCount}/${labour.timesheetCount}`}
          hint="approved"
        />
      </div>

      {buckets.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <p className="text-sm font-semibold">Logged hours by type</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {buckets.map(([label, mins]) => (
                <span
                  key={label}
                  className="rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground"
                >
                  {label}: <span className="text-foreground">{minutesToHm(mins)}</span>
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {labour.timesheetCount === 0 && (
        <p className="text-sm text-muted-foreground">
          No logged hours yet — timesheets appear here once crew clock out of their shifts.
        </p>
      )}
    </div>
  );
}

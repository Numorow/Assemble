import Link from "next/link";
import { MapPin, Clock3, ChevronRight } from "lucide-react";
import { ConfirmBadge } from "@/components/admin/schedule/shift-status-badges";
import { formatAwstDate, formatAwstTime } from "@/lib/time/awst";
import { minutesToHm, scheduledMinutes } from "@/lib/time/duration";
import type { EmployeeShift } from "@/lib/queries/employee";

export function ShiftCard({
  shift,
  showDate = true,
  footer,
}: {
  shift: EmployeeShift;
  showDate?: boolean;
  footer?: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Link
        href={`/app/roster/${shift.id}`}
        className="flex items-center gap-3 p-3 transition-colors hover:bg-muted/50"
      >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-semibold">
            {shift.event?.name ?? "Shift"}
          </span>
          <ConfirmBadge status={shift.confirm_status} />
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Clock3 className="h-3.5 w-3.5" />
            {showDate && `${formatAwstDate(shift.start_at)} · `}
            {formatAwstTime(shift.start_at)}–{formatAwstTime(shift.end_at)}
            <span className="text-muted-foreground/70">
              ({minutesToHm(
                scheduledMinutes(shift.start_at, shift.end_at, shift.break_minutes),
              )})
            </span>
          </span>
          {shift.classification && (
            <span className="rounded bg-muted px-1.5 py-0.5 font-medium text-foreground">
              {shift.classification.name}
            </span>
          )}
          {shift.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" /> {shift.location}
            </span>
          )}
        </div>
      </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </Link>
      {footer && <div className="border-t p-3">{footer}</div>}
    </div>
  );
}

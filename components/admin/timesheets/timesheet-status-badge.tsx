import { cn } from "@/lib/utils";
import {
  TIMESHEET_STATUS_LABELS,
  TIMESHEET_STATUS_STYLES,
  type TimesheetStatus,
} from "@/lib/constants/timesheets";

export function TimesheetStatusBadge({ status }: { status: TimesheetStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
        TIMESHEET_STATUS_STYLES[status],
      )}
    >
      {TIMESHEET_STATUS_LABELS[status]}
    </span>
  );
}

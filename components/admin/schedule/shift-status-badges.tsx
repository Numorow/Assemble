import { cn } from "@/lib/utils";
import {
  CONFIRM_STATUS_LABELS,
  CONFIRM_STATUS_STYLES,
  CLOCK_STATUS_LABELS,
  CLOCK_STATUS_STYLES,
  type ShiftConfirmStatus,
  type ClockStatus,
} from "@/lib/constants/shifts";

const base =
  "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium";

export function ConfirmBadge({ status }: { status: ShiftConfirmStatus }) {
  return (
    <span className={cn(base, CONFIRM_STATUS_STYLES[status])}>
      {CONFIRM_STATUS_LABELS[status]}
    </span>
  );
}

export function ClockBadge({ status }: { status: ClockStatus }) {
  return (
    <span className={cn(base, CLOCK_STATUS_STYLES[status])}>
      {CLOCK_STATUS_LABELS[status]}
    </span>
  );
}

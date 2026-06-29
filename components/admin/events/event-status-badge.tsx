import { cn } from "@/lib/utils";
import {
  EVENT_STATUS_LABELS,
  EVENT_STATUS_STYLES,
  type EventStatus,
} from "@/lib/constants/events";

export function EventStatusBadge({ status }: { status: EventStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
        EVENT_STATUS_STYLES[status],
      )}
    >
      {EVENT_STATUS_LABELS[status]}
    </span>
  );
}

"use client";

import { useDroppable } from "@dnd-kit/core";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export type CellUnavailability = {
  /** True when an unavailable/leave block covers the whole AWST day. */
  allDay: boolean;
  /** Kind of the block that spans the full day (drives the all-day label). */
  fullKind?: string;
  /** "Unavailable" / "On leave", or the time window(s) for partial days. */
  label: string;
  tooltip: string;
};

export function DayCell({
  id,
  isWeekend,
  isHoliday,
  isToday,
  unavailability,
  canManage,
  onAdd,
  children,
}: {
  id: string;
  isWeekend?: boolean;
  isHoliday?: boolean;
  isToday?: boolean;
  unavailability?: CellUnavailability;
  canManage?: boolean;
  onAdd?: () => void;
  children?: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      title={unavailability?.tooltip}
      className={cn(
        "group/cell relative min-h-[3.5rem] min-w-0 border-b border-r px-0.5 py-1",
        isWeekend && "bg-muted/30",
        isHoliday && "bg-warning/5",
        isToday && "bg-accent/40",
        // Unavailable/leave shading wins over weekend/holiday/today tints so a
        // scheduler can spot it at a glance; dropping is still allowed (the
        // conflict engine surfaces it as a warning, not a block).
        unavailability && "bg-destructive/5",
        isOver && "bg-info/10 ring-1 ring-inset ring-info",
      )}
    >
      <div className={cn("space-y-1", unavailability && "pb-4")}>{children}</div>
      {unavailability && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 truncate px-1 pb-0.5 text-[9px] font-medium leading-4 text-destructive/80">
          {unavailability.label}
        </div>
      )}
      {canManage && onAdd && (
        <button
          type="button"
          onClick={onAdd}
          aria-label="Add shift"
          className="absolute right-0.5 top-0.5 hidden rounded p-0.5 text-muted-foreground hover:bg-muted group-hover/cell:block"
        >
          <Plus className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

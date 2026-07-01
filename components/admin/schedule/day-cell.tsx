"use client";

import { useDroppable } from "@dnd-kit/core";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export function DayCell({
  id,
  isWeekend,
  isHoliday,
  isToday,
  canManage,
  onAdd,
  children,
}: {
  id: string;
  isWeekend?: boolean;
  isHoliday?: boolean;
  isToday?: boolean;
  canManage?: boolean;
  onAdd?: () => void;
  children?: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "group/cell relative min-h-[3.5rem] min-w-0 border-b border-r p-1",
        isWeekend && "bg-muted/30",
        isHoliday && "bg-warning/5",
        isToday && "bg-accent/40",
        isOver && "bg-info/10 ring-1 ring-inset ring-info",
      )}
    >
      <div className="space-y-1">{children}</div>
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

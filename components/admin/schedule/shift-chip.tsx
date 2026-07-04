"use client";

import { useDraggable } from "@dnd-kit/core";
import { Lock, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatAwstTime } from "@/lib/time/awst";
import {
  CLOCK_STATUS_DOT,
  CLOCK_STATUS_LABELS,
  getShiftGlow,
  SHIFT_GLOW_CLASSES,
} from "@/lib/constants/shifts";
import type { ScheduleShift } from "@/lib/queries/schedule";

export function ShiftChip({
  shift,
  warnSeverity,
  draggable,
  onOpen,
  onDelete,
}: {
  shift: ScheduleShift;
  warnSeverity: "block" | "warn" | "info" | null;
  draggable: boolean;
  onOpen: () => void;
  onDelete?: () => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging, transform } =
    useDraggable({ id: shift.id, disabled: !draggable });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, zIndex: 50 }
    : undefined;

  const glow = getShiftGlow(shift);

  return (
    <div className="group relative">
      <button
        ref={setNodeRef}
        style={style}
        type="button"
        onClick={onOpen}
        {...(draggable ? listeners : {})}
        {...attributes}
        className={cn(
          "flex w-full min-w-0 flex-col gap-0.5 rounded-md border bg-card px-1.5 py-1 text-left text-[11px] leading-tight transition-colors hover:border-foreground/30",
          draggable && "cursor-grab active:cursor-grabbing",
          isDragging && "opacity-50",
          shift.confirm_status === "cancelled" && "opacity-50 line-through",
          glow && SHIFT_GLOW_CLASSES[glow],
        )}
      >
        <div className="flex min-w-0 items-center gap-1">
          {warnSeverity === "block" || warnSeverity === "warn" ? (
            <span
              className={cn(
                "h-1.5 w-1.5 shrink-0 rounded-full",
                warnSeverity === "block" ? "bg-destructive" : "bg-warning",
              )}
            />
          ) : null}
          <span className="truncate font-medium">
            {formatAwstTime(shift.start_at)}–{formatAwstTime(shift.end_at)}
          </span>
          <span className="ml-auto flex shrink-0 items-center gap-1">
            {shift.clock_status !== "not_started" && (
              <span
                title={`Clock: ${CLOCK_STATUS_LABELS[shift.clock_status]}`}
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  CLOCK_STATUS_DOT[shift.clock_status],
                )}
              />
            )}
            {shift.locked && (
              <Lock className="h-2.5 w-2.5 text-muted-foreground" />
            )}
          </span>
        </div>
        <span className="flex min-w-0 items-center gap-1 text-muted-foreground">
          {shift.is_unscheduled && (
            <span className="shrink-0 rounded-sm bg-warning/15 px-1 text-[9px] font-medium leading-3 text-warning">
              Unscheduled
            </span>
          )}
          <span className="truncate">
            {shift.event?.name ?? (shift.is_unscheduled ? "General work" : "—")}
          </span>
        </span>
        {shift.classification && (
          <span className="truncate text-muted-foreground/80">
            {shift.classification.name}
          </span>
        )}
      </button>

      {onDelete && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          title="Delete shift"
          aria-label="Delete shift"
          className="absolute bottom-0.5 right-0.5 z-10 hidden h-5 w-5 items-center justify-center rounded-full border bg-card text-muted-foreground shadow-sm hover:border-destructive hover:bg-destructive hover:text-destructive-foreground group-hover:flex"
        >
          <Trash2 className="h-2.5 w-2.5" />
        </button>
      )}
    </div>
  );
}

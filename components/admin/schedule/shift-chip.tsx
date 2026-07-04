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
  // Role is the priority label; fall back to the event / unscheduled marker.
  const roleLabel =
    shift.classification?.name ??
    (shift.is_unscheduled ? "Unscheduled" : shift.event?.name ?? "—");
  const footerColor = shift.classification?.color ?? null;
  const hasWarn = warnSeverity === "block" || warnSeverity === "warn";
  const hasClock = shift.clock_status !== "not_started";

  const title = [
    `${formatAwstTime(shift.start_at)}–${formatAwstTime(shift.end_at)}`,
    shift.event?.name ?? (shift.is_unscheduled ? "Unscheduled" : null),
    shift.classification?.name,
    shift.locked ? "Locked" : null,
    hasClock ? CLOCK_STATUS_LABELS[shift.clock_status] : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="group relative">
      <button
        ref={setNodeRef}
        style={{ fontSize: "clamp(9px, 0.75vw, 11px)", ...style }}
        type="button"
        onClick={onOpen}
        title={title}
        {...(draggable ? listeners : {})}
        {...attributes}
        className={cn(
          "relative flex w-full min-w-0 flex-col overflow-hidden rounded-md border bg-card text-left leading-tight transition-colors hover:border-foreground/30",
          draggable && "cursor-grab active:cursor-grabbing",
          isDragging && "opacity-50",
          shift.confirm_status === "cancelled" && "opacity-50 line-through",
          glow && SHIFT_GLOW_CLASSES[glow],
        )}
      >
        {/* Status cluster — corner, so it never steals width from the content */}
        {(hasWarn || hasClock || shift.locked) && (
          <span className="absolute right-0.5 top-0.5 z-10 flex items-center gap-0.5">
            {hasWarn && (
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  warnSeverity === "block" ? "bg-destructive" : "bg-warning",
                )}
              />
            )}
            {hasClock && (
              <span
                className={cn("h-1.5 w-1.5 rounded-full", CLOCK_STATUS_DOT[shift.clock_status])}
              />
            )}
            {shift.locked && <Lock className="h-2.5 w-2.5 text-muted-foreground" />}
          </span>
        )}

        {/* Body: stacked times + prioritized role */}
        <span className="flex min-w-0 flex-col gap-0.5 px-1 py-1">
          <span className="font-semibold tabular-nums">
            {formatAwstTime(shift.start_at)}
          </span>
          <span className="tabular-nums text-muted-foreground">
            {formatAwstTime(shift.end_at)}
          </span>
          <span className="truncate font-medium text-muted-foreground/90">
            {roleLabel}
          </span>
        </span>

        {/* Role colour footer bar */}
        {footerColor && (
          <span
            className="h-1.5 w-full shrink-0"
            style={{ backgroundColor: footerColor }}
          />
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
          className="absolute right-0.5 top-0.5 z-20 hidden h-5 w-5 items-center justify-center rounded-full border bg-card text-muted-foreground shadow-sm hover:border-destructive hover:bg-destructive hover:text-destructive-foreground group-hover:flex"
        >
          <Trash2 className="h-2.5 w-2.5" />
        </button>
      )}
    </div>
  );
}

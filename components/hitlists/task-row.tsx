"use client";

import { Camera, Check, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import type { HitlistTask } from "@/lib/queries/hitlists-shared";
import { formatWhen, personInitials, personName } from "./names";

export function TaskRow({
  task,
  canWrite,
  onToggle,
  onOpen,
}: {
  task: HitlistTask;
  canWrite: boolean;
  onToggle: (task: HitlistTask) => void;
  onOpen: (task: HitlistTask) => void;
}) {
  const done = !!task.completed_at;
  const pendingSave = task.id.startsWith("temp-");
  const assignee = task.assignee?.profile ?? null;
  const firstPhoto = task.photos[0];

  return (
    <div
      className={cn(
        "flex items-stretch rounded-xl border bg-card transition-colors",
        done && "bg-muted/30",
        pendingSave && "opacity-60",
      )}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={done ? `Undo: ${task.title}` : `Done: ${task.title}`}
        disabled={!canWrite || pendingSave}
        onClick={() => onToggle(task)}
        className="grid w-12 shrink-0 place-items-center disabled:cursor-default"
      >
        <span
          className={cn(
            "grid h-6 w-6 place-items-center rounded-full border-2 transition-colors",
            done
              ? "border-success bg-success text-white"
              : "border-muted-foreground/50 bg-background",
          )}
        >
          {done && <Check className="h-4 w-4 stroke-[3]" aria-hidden />}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onOpen(task)}
        disabled={pendingSave}
        className="flex min-h-12 min-w-0 flex-1 items-center gap-3 py-2.5 pr-3 text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {task.is_priority && !done && (
              <Star className="h-3.5 w-3.5 shrink-0 fill-primary text-primary" aria-label="Priority" />
            )}
            <span
              className={cn(
                "text-sm font-medium leading-snug",
                done && "text-muted-foreground line-through decoration-muted-foreground/70",
              )}
            >
              {task.title}
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            {done ? (
              <span>
                Done · {personName(task.completer)}
                {task.completed_at && ` · ${formatWhen(task.completed_at)}`}
              </span>
            ) : (
              <>
                {assignee && <span>{personName(assignee)}</span>}
                {task.notes && <span className="truncate">{task.notes}</span>}
              </>
            )}
            {task.photos.length > 0 && (
              <span className="inline-flex items-center gap-1">
                <Camera className="h-3.5 w-3.5" />
                {task.photos.length}
              </span>
            )}
          </div>
        </div>

        {firstPhoto?.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={firstPhoto.url}
            alt=""
            className="h-10 w-10 shrink-0 rounded-md border object-cover"
          />
        ) : assignee && !done ? (
          <span
            className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-muted text-[10px] font-semibold"
            title={personName(assignee)}
          >
            {personInitials(assignee)}
          </span>
        ) : null}
      </button>
    </div>
  );
}

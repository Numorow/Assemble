"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, Loader2, Star, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { deleteTask, updateTask } from "@/lib/actions/hitlists";
import type { HitlistAssignee, HitlistPhoto, HitlistTask } from "@/lib/queries/hitlists-shared";
import { TASK_NOTES_MAX, TASK_TITLE_MAX } from "@/lib/constants/hitlists";
import { AssigneeSelect } from "./assignee-select";
import { TaskPhotoGrid } from "./task-photos";
import { PhotoCapture } from "./photo-capture";
import { PhotoViewer } from "./photo-viewer";
import { formatWhen, personName } from "./names";

const inputCls =
  "flex min-h-16 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50";

export function TaskSheet({
  task,
  open,
  onOpenChange,
  canWrite,
  canDelete,
  assignees,
  onToggle,
  onTaskChange,
  onTaskDeleted,
}: {
  task: HitlistTask | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  canWrite: boolean;
  canDelete: boolean;
  assignees: HitlistAssignee[];
  onToggle: (task: HitlistTask) => void;
  onTaskChange: (task: HitlistTask) => void;
  onTaskDeleted: (taskId: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [pending, start] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [viewing, setViewing] = useState<HitlistPhoto | null>(null);

  // Re-seed the editable fields when a different task opens.
  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setNotes(task.notes ?? "");
    setConfirmDelete(false);
  }, [task?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!task) return null;
  const done = !!task.completed_at;
  const dirty = title.trim() !== task.title || notes.trim() !== (task.notes ?? "");

  function save() {
    if (!task) return;
    const t = title.trim();
    if (!t) {
      toast.error("Type what needs doing");
      return;
    }
    start(async () => {
      const res = await updateTask(task.id, { title: t, notes: notes.trim() || null });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      if (res.task) onTaskChange(res.task);
    });
  }

  function patch(input: { isPriority?: boolean; assignedEmployeeId?: string | null }) {
    if (!task) return;
    start(async () => {
      const res = await updateTask(task.id, input);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      if (res.task) onTaskChange(res.task);
    });
  }

  function remove() {
    if (!task) return;
    start(async () => {
      const res = await deleteTask(task.id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      onTaskDeleted(task.id);
      onOpenChange(false);
    });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl p-4 pb-safe sm:max-w-lg"
      >
        <SheetHeader className="text-left">
          <SheetTitle className="sr-only">Task</SheetTitle>
          <SheetDescription className="sr-only">Edit this task</SheetDescription>
        </SheetHeader>

        <div className="space-y-4 pb-4">
          <div className="flex items-start gap-2">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="task-title">Task</Label>
              <Input
                id="task-title"
                value={title}
                maxLength={TASK_TITLE_MAX}
                disabled={!canWrite}
                onChange={(e) => setTitle(e.target.value)}
                className={cn("h-10 text-base", done && "line-through text-muted-foreground")}
              />
            </div>
            <button
              type="button"
              aria-pressed={task.is_priority}
              aria-label="Priority"
              disabled={!canWrite || pending}
              onClick={() => patch({ isPriority: !task.is_priority })}
              className={cn(
                "mt-6 grid h-10 w-10 shrink-0 place-items-center rounded-md border transition-colors",
                task.is_priority ? "border-primary bg-primary/15 text-primary" : "text-muted-foreground",
              )}
            >
              <Star className={cn("h-4 w-4", task.is_priority && "fill-primary")} />
            </button>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-notes">Notes</Label>
            <textarea
              id="task-notes"
              value={notes}
              maxLength={TASK_NOTES_MAX}
              disabled={!canWrite}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Where, what with, anything the crew should know."
              className={inputCls}
            />
          </div>

          {dirty && canWrite && (
            <Button type="button" size="sm" onClick={save} disabled={pending}>
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save
            </Button>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="task-assignee">Assigned to</Label>
            <AssigneeSelect
              id="task-assignee"
              value={task.assigned_employee_id}
              assignees={assignees}
              disabled={!canWrite || pending}
              onChange={(v) => patch({ assignedEmployeeId: v })}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Photos</Label>
              {canWrite && <PhotoCapture task={task} onTaskChange={onTaskChange} />}
            </div>
            <TaskPhotoGrid photos={task.photos} onOpen={setViewing} />
            {task.photos.length === 0 && (
              <p className="text-xs text-muted-foreground">
                No photos yet. Take one and mark it up to show exactly what needs doing.
              </p>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            Added by {personName(task.creator)} · {formatWhen(task.created_at)}
            {done && task.completed_at && (
              <>
                <br />
                Done by {personName(task.completer)} · {formatWhen(task.completed_at)}
              </>
            )}
          </p>

          <div className="flex items-center gap-2 pt-1">
            {canWrite && (
              <Button
                type="button"
                className="h-11 flex-1"
                variant={done ? "outline" : "default"}
                onClick={() => onToggle(task)}
              >
                {done ? (
                  <>
                    <Undo2 className="mr-2 h-4 w-4" /> Undo
                  </>
                ) : (
                  <>
                    <Check className="mr-2 h-4 w-4" /> Done
                  </>
                )}
              </Button>
            )}
            {canDelete && !confirmDelete && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-11 w-11 text-muted-foreground hover:text-destructive"
                aria-label="Delete task"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
          {confirmDelete && (
            <div className="flex items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
              <span>Delete this task and its photos?</span>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                  Keep
                </Button>
                <Button type="button" size="sm" variant="destructive" onClick={remove} disabled={pending}>
                  Delete
                </Button>
              </div>
            </div>
          )}
        </div>

        <PhotoViewer
          photo={viewing}
          task={task}
          canWrite={canWrite}
          onClose={() => setViewing(null)}
          onTaskChange={(t) => {
            onTaskChange(t);
            setViewing((cur) => (cur ? (t.photos.find((p) => p.id === cur.id) ?? null) : null));
          }}
        />
      </SheetContent>
    </Sheet>
  );
}

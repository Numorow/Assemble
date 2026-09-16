"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarRange,
  ChevronDown,
  ChevronLeft,
  ListChecks,
  Plus,
  Settings2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { addTask, refreshHitlist, setTaskDone, updateHitlist } from "@/lib/actions/hitlists";
import {
  sortTasks,
  type HitlistAssignee,
  type HitlistDetail,
  type HitlistSummary,
  type HitlistTask,
} from "@/lib/queries/hitlists-shared";
import { TASK_TITLE_MAX } from "@/lib/constants/hitlists";
import { HitlistProgress } from "./hitlist-progress";
import { HitlistSettingsSheet, type StaffOption } from "./hitlist-settings-sheet";
import { TaskRow } from "./task-row";
import { TaskSheet } from "./task-sheet";
import { useHitlistLive, type HitlistLiveEvent } from "./use-hitlist-live";
import { hitlistHref, personName } from "./names";

export type BoardUser = {
  userId: string;
  name: string;
  employeeId: string | null;
  canManage: boolean;
  isAdmin: boolean;
};

const HOLD_MS = 700;

type TaskRowFields = Partial<
  Pick<
    HitlistTask,
    | "id"
    | "hitlist_id"
    | "title"
    | "notes"
    | "is_priority"
    | "assigned_employee_id"
    | "position"
    | "completed_at"
    | "completed_by"
    | "created_by"
    | "created_at"
    | "updated_at"
  >
>;

function placeholderTask(hitlistId: string, rec: TaskRowFields): HitlistTask {
  const now = new Date().toISOString();
  return {
    id: rec.id ?? `temp-${Date.now()}`,
    hitlist_id: hitlistId,
    title: rec.title ?? "",
    notes: rec.notes ?? null,
    is_priority: rec.is_priority ?? false,
    assigned_employee_id: rec.assigned_employee_id ?? null,
    position: rec.position ?? Number.MAX_SAFE_INTEGER,
    completed_at: rec.completed_at ?? null,
    completed_by: rec.completed_by ?? null,
    created_by: rec.created_by ?? null,
    created_at: rec.created_at ?? now,
    updated_at: rec.updated_at ?? now,
    assignee: null,
    completer: null,
    creator: null,
    photos: [],
  };
}

function uniqueById(tasks: HitlistTask[]): HitlistTask[] {
  const seen = new Set<string>();
  return tasks.filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true)));
}

/** Keeps just-ticked rows where they were for a moment so the strike-through
 *  reads before the row slides down into Done. */
function applyHold(sorted: HitlistTask[], holding: Record<string, number>): HitlistTask[] {
  const ids = Object.keys(holding);
  if (ids.length === 0) return sorted;
  const out = sorted.filter((t) => !(t.id in holding));
  for (const id of ids) {
    const task = sorted.find((t) => t.id === id);
    if (!task) continue;
    out.splice(Math.min(holding[id], out.length), 0, task);
  }
  return out;
}

export function HitlistBoard({
  initial,
  assignees,
  staff,
  me,
  surface,
}: {
  initial: HitlistDetail;
  assignees: HitlistAssignee[];
  staff: StaffOption[];
  me: BoardUser;
  surface: "employee" | "admin";
}) {
  const router = useRouter();
  const [hitlist, setHitlist] = useState<HitlistSummary>(initial);
  const [tasks, setTasks] = useState<HitlistTask[]>(initial.tasks);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showDone, setShowDone] = useState(true);
  const [holding, setHolding] = useState<Record<string, number>>({});
  const [draft, setDraft] = useState("");
  const pendingRef = useRef(new Set<string>());
  const orderRef = useRef<string[]>([]);
  const refreshTimer = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const canWrite = hitlist.status === "open";
  const openTasks = useMemo(() => tasks.filter((t) => !t.completed_at), [tasks]);
  const doneCount = tasks.length - openTasks.length;

  // ---- server reconciliation -------------------------------------------

  const applyServer = useCallback((fresh: HitlistDetail) => {
    setHitlist(fresh);
    setTasks((prev) => {
      const pending = pendingRef.current;
      const prevById = new Map(prev.map((t) => [t.id, t]));
      const merged = fresh.tasks.map((t) => (pending.has(t.id) ? (prevById.get(t.id) ?? t) : t));
      const temps = prev.filter((t) => t.id.startsWith("temp-"));
      return uniqueById([...merged, ...temps]);
    });
  }, []);

  const scheduleRefresh = useCallback(() => {
    if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(async () => {
      refreshTimer.current = null;
      const res = await refreshHitlist(hitlist.id);
      if (res.hitlist) applyServer(res.hitlist);
    }, 250);
  }, [hitlist.id, applyServer]);

  const onLive = useCallback(
    (e: HitlistLiveEvent) => {
      if (e.table === "hitlist_tasks") {
        if (e.op === "DELETE") {
          const id = e.old?.id as string | undefined;
          if (id) setTasks((prev) => prev.filter((t) => t.id !== id));
        } else {
          const rec = e.record as TaskRowFields | null;
          if (rec?.id && !pendingRef.current.has(rec.id)) {
            setTasks((prev) => {
              const idx = prev.findIndex((t) => t.id === rec.id);
              if (idx === -1) return [...prev, placeholderTask(hitlist.id, rec)];
              const next = [...prev];
              next[idx] = { ...next[idx], ...rec };
              return next;
            });
          }
        }
      }
      scheduleRefresh();
    },
    [hitlist.id, scheduleRefresh],
  );

  useHitlistLive(hitlist.id, onLive, scheduleRefresh);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") scheduleRefresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [scheduleRefresh]);

  // ---- display order -----------------------------------------------------

  const display = useMemo(() => applyHold(sortTasks(tasks), holding), [tasks, holding]);
  useEffect(() => {
    orderRef.current = display.map((t) => t.id);
  }, [display]);
  const displayOpen = display.filter((t) => !t.completed_at || t.id in holding);
  const displayDone = display.filter((t) => t.completed_at && !(t.id in holding));

  // ---- mutations -----------------------------------------------------------

  const replaceTask = useCallback((task: HitlistTask) => {
    setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
  }, []);

  async function toggle(task: HitlistTask) {
    if (!canWrite || task.id.startsWith("temp-")) return;
    const next = !task.completed_at;
    const prevIndex = Math.max(0, orderRef.current.indexOf(task.id));
    setHolding((h) => ({ ...h, [task.id]: prevIndex }));
    window.setTimeout(() => {
      setHolding((h) => {
        const rest = { ...h };
        delete rest[task.id];
        return rest;
      });
    }, HOLD_MS);

    pendingRef.current.add(task.id);
    const nowIso = new Date().toISOString();
    replaceTask({
      ...task,
      completed_at: next ? nowIso : null,
      completed_by: next ? me.userId : null,
      completer: next ? { full_name: me.name, preferred_name: null } : null,
    });
    const res = await setTaskDone(task.id, next);
    pendingRef.current.delete(task.id);
    if (res.error) {
      replaceTask(task);
      toast.error(res.error);
      return;
    }
    if (res.task) replaceTask(res.task);
  }

  async function quickAdd(): Promise<HitlistTask | null> {
    const title = draft.trim();
    if (!title) {
      toast.error("Type what needs doing");
      inputRef.current?.focus();
      return null;
    }
    setDraft("");
    inputRef.current?.focus();
    const tempId = `temp-${Date.now()}`;
    const nowIso = new Date().toISOString();
    setTasks((prev) => [
      ...prev,
      {
        ...placeholderTask(hitlist.id, { id: tempId, title, created_by: me.userId, created_at: nowIso }),
        creator: { full_name: me.name, preferred_name: null },
      },
    ]);
    const res = await addTask(hitlist.id, { title });
    if (res.error || !res.task) {
      setTasks((prev) => prev.filter((t) => t.id !== tempId));
      setDraft(title);
      toast.error(res.error ?? "Couldn't add the task");
      return null;
    }
    const task = res.task;
    setTasks((prev) => uniqueById(prev.map((t) => (t.id === tempId ? task : t))));
    return task;
  }

  async function closeList() {
    const res = await updateHitlist(hitlist.id, { status: "closed" });
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setHitlist((h) => ({ ...h, status: "closed", closed_at: new Date().toISOString() }));
    toast.success("List closed");
  }

  const selected = selectedId ? (tasks.find((t) => t.id === selectedId) ?? null) : null;
  const backHref = hitlistHref(surface);
  const BackIcon = surface === "admin" ? ArrowLeft : ChevronLeft;

  return (
    <div className={cn("space-y-4", surface === "employee" ? "py-3" : "")}>
      <Link
        href={backHref}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <BackIcon className="h-4 w-4" /> Hitlists
      </Link>

      <header className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1
              className={cn(
                "font-bold tracking-tight",
                surface === "admin" ? "text-2xl" : "text-xl",
              )}
            >
              {hitlist.name}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              {hitlist.event && (
                <span className="inline-flex items-center gap-1">
                  <CalendarRange className="h-3.5 w-3.5" />
                  {surface === "admin" ? (
                    <Link href={`/admin/events/${hitlist.event.id}`} className="hover:underline">
                      {hitlist.event.name}
                    </Link>
                  ) : (
                    hitlist.event.name
                  )}
                </span>
              )}
              {hitlist.supervisor && (
                <span className="inline-flex items-center gap-1">
                  <UserRound className="h-3.5 w-3.5" />
                  Supervisor: {personName(hitlist.supervisor)}
                </span>
              )}
              {hitlist.status === "closed" && <Badge variant="secondary">Closed</Badge>}
            </div>
            {hitlist.description && (
              <p className="mt-1 text-sm text-muted-foreground">{hitlist.description}</p>
            )}
          </div>
          {me.canManage && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="List settings"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings2 className="h-4 w-4" />
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <HitlistProgress done={doneCount} total={tasks.length} className="flex-1" />
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
            {tasks.length === 0
              ? "No tasks yet"
              : openTasks.length === 0
                ? "All done"
                : `${doneCount} of ${tasks.length} done`}
          </span>
        </div>
      </header>

      {canWrite ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void quickAdd();
          }}
          className="sticky top-14 z-20 -mx-1 flex items-center gap-2 rounded-xl border bg-background/95 p-1.5 shadow-sm backdrop-blur md:top-16"
        >
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={TASK_TITLE_MAX}
            placeholder="Add a task"
            aria-label="Add a task"
            enterKeyHint="done"
            autoComplete="off"
            className="h-10 min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-muted-foreground sm:text-sm"
          />
          <Button type="submit" size="icon" className="h-10 w-10 shrink-0" aria-label="Add">
            <Plus className="h-5 w-5" />
          </Button>
        </form>
      ) : (
        <div className="rounded-xl border border-dashed bg-muted/30 p-3 text-sm text-muted-foreground">
          This list is closed. Tasks can&apos;t be changed.
          {me.canManage && " Reopen it from the settings if there's more to do."}
        </div>
      )}

      {tasks.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 p-8 text-center">
          <ListChecks className="h-6 w-6 text-muted-foreground" />
          <p className="mt-2 max-w-xs text-sm text-muted-foreground">
            Nothing on the list yet. Add the first task above.
          </p>
        </div>
      )}

      {tasks.length > 0 && openTasks.length === 0 && canWrite && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-success/40 bg-success/10 p-3 text-sm">
          <span>All done.</span>
          {me.canManage && (
            <Button type="button" size="sm" variant="outline" onClick={closeList}>
              Close the list
            </Button>
          )}
        </div>
      )}

      {displayOpen.length > 0 && (
        <section className="space-y-2" aria-label="Open tasks">
          {displayOpen.map((t) => (
            <TaskRow
              key={t.id}
              task={t}
              canWrite={canWrite}
              onToggle={toggle}
              onOpen={(task) => setSelectedId(task.id)}
            />
          ))}
        </section>
      )}

      {displayDone.length > 0 && (
        <section className="space-y-2" aria-label="Done tasks">
          <button
            type="button"
            onClick={() => setShowDone((s) => !s)}
            className="flex w-full items-center gap-1 pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            aria-expanded={showDone}
          >
            <ChevronDown className={cn("h-4 w-4 transition-transform", !showDone && "-rotate-90")} />
            Done ({displayDone.length})
          </button>
          {showDone &&
            displayDone.map((t) => (
              <TaskRow
                key={t.id}
                task={t}
                canWrite={canWrite}
                onToggle={toggle}
                onOpen={(task) => setSelectedId(task.id)}
              />
            ))}
        </section>
      )}

      <TaskSheet
        task={selected}
        open={!!selected}
        onOpenChange={(o) => !o && setSelectedId(null)}
        canWrite={canWrite}
        canDelete={!!selected && (me.canManage || selected.created_by === me.userId)}
        assignees={assignees}
        onToggle={toggle}
        onTaskChange={replaceTask}
        onTaskDeleted={(id) => setTasks((prev) => prev.filter((t) => t.id !== id))}
      />

      {me.canManage && (
        <HitlistSettingsSheet
          hitlist={hitlist}
          staff={staff}
          isAdmin={me.isAdmin}
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          onChange={(h) => setHitlist((cur) => ({ ...cur, ...h }))}
          onDeleted={() => router.push(backHref)}
        />
      )}
    </div>
  );
}

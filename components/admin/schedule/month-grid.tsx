"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ShiftChip } from "./shift-chip";
import { DayCell, type CellUnavailability } from "./day-cell";
import { CrewAvatar } from "./crew-avatar";
import {
  addDaysToDayKey,
  awstDateTimeToUtc,
  awstDayKey,
  formatAwstTime,
  moveIsoRangeToDay,
} from "@/lib/time/awst";
import {
  AVAILABILITY_LABELS,
  type AvailabilityKind,
} from "@/lib/constants/availability";
import {
  computeWarnings,
  worstSeverity,
  type WarningCtx,
} from "@/lib/scheduling/conflicts";
import {
  formatWindowRange,
  type FortnightHours,
} from "@/lib/scheduling/fortnight-hours";
import { minutesToHm, minutesToWholeH } from "@/lib/time/duration";
import {
  moveShift,
  assignEmployee,
  duplicateShift,
  deleteShift,
} from "@/app/(admin)/admin/schedule/actions";
import type {
  ScheduleShift,
  ScheduleEmployee,
  PublicHoliday,
  AvailabilityRow,
} from "@/lib/queries/schedule";
import type { CreatePrefill } from "./create-shift-dialog";

const UNASSIGNED = "unassigned";
const DOW = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const encodeCell = (empId: string, dayKey: string) =>
  `cell::${empId}::${dayKey}`;
const decodeCell = (id: string) => {
  const [, empId, dayKey] = id.split("::");
  return { empId, dayKey };
};

function empLabel(e: ScheduleEmployee) {
  return e.profile?.preferred_name || e.profile?.full_name || "Unnamed";
}

function nameInitials(label: string) {
  const parts = label.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function MonthGrid({
  monthKey,
  shifts: initialShifts,
  employees,
  fortnightHours,
  holidays,
  availability,
  ctx,
  canManage,
  onOpenShift,
  onAdd,
}: {
  monthKey: string; // "YYYY-MM"
  shifts: ScheduleShift[];
  employees: ScheduleEmployee[];
  fortnightHours?: FortnightHours;
  holidays: PublicHoliday[];
  availability: AvailabilityRow[];
  ctx: WarningCtx;
  canManage: boolean;
  onOpenShift: (s: ScheduleShift) => void;
  onAdd: (prefill: CreatePrefill) => void;
}) {
  const router = useRouter();
  const [shifts, setShifts] = useState(initialShifts);
  useEffect(() => setShifts(initialShifts), [initialShifts]);
  const [pendingDelete, setPendingDelete] = useState<ScheduleShift | null>(null);
  const [saveAudit, setSaveAudit] = useState(true);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );
  const suppressClick = useRef(false);
  // Live Shift-key state so a Shift+drag duplicates instead of moving.
  const dupKeyRef = useRef(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      dupKeyRef.current = e.shiftKey;
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
    };
  }, []);

  const days = useMemo(() => {
    const [y, m] = monthKey.split("-").map(Number);
    const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const todayKey = awstDayKey(new Date().toISOString());
    return Array.from({ length: count }, (_, i) => {
      const day = i + 1;
      const dow = new Date(Date.UTC(y, m - 1, day)).getUTCDay();
      const key = `${monthKey}-${String(day).padStart(2, "0")}`;
      return {
        key,
        day,
        dow,
        weekend: dow === 0 || dow === 6,
        isToday: key === todayKey,
      };
    });
  }, [monthKey]);

  const holidaySet = useMemo(
    () => new Set(holidays.map((h) => h.holiday_date)),
    [holidays],
  );

  const buckets = useMemo(() => {
    const m = new Map<string, Map<string, ScheduleShift[]>>();
    for (const s of shifts) {
      const ek = s.assigned_employee_id ?? UNASSIGNED;
      const dk = awstDayKey(s.start_at);
      if (!m.has(ek)) m.set(ek, new Map());
      const dm = m.get(ek)!;
      if (!dm.has(dk)) dm.set(dk, []);
      dm.get(dk)!.push(s);
    }
    return m;
  }, [shifts]);

  // empId → dayKey → cell summary for unavailable/leave blocks, so the grid
  // shows *why* someone shouldn't be dropped on a day, not just a warn dot.
  const unavailByCell = useMemo(() => {
    const m = new Map<string, Map<string, CellUnavailability>>();
    // Stable order so multi-block days label deterministically (earliest first).
    const sorted = [...availability].sort((a, b) => a.start_at.localeCompare(b.start_at));
    for (const a of sorted) {
      const kind = a.kind as AvailabilityKind;
      if (kind !== "unavailable" && kind !== "leave") continue;
      const startMs = new Date(a.start_at).getTime();
      const endMs = new Date(a.end_at).getTime();
      if (!(endMs > startMs)) continue;
      const lastKey = awstDayKey(new Date(endMs - 1).toISOString());
      for (
        let dayKey = awstDayKey(a.start_at);
        dayKey <= lastKey;
        dayKey = addDaysToDayKey(dayKey, 1)
      ) {
        const dayStartMs = new Date(awstDateTimeToUtc(dayKey, 0, 0)).getTime();
        const dayEndMs = dayStartMs + 24 * 60 * 60_000;
        const full = startMs <= dayStartMs && endMs >= dayEndMs;
        const label = full
          ? AVAILABILITY_LABELS[kind]
          : `${formatAwstTime(new Date(Math.max(startMs, dayStartMs)).toISOString())}–${formatAwstTime(new Date(Math.min(endMs, dayEndMs)).toISOString())}`;
        const tooltip = `${AVAILABILITY_LABELS[kind]}${a.note ? ` — ${a.note}` : ""}`;
        if (!m.has(a.employee_id)) m.set(a.employee_id, new Map());
        const dm = m.get(a.employee_id)!;
        const prev = dm.get(dayKey);
        const allDay = (prev?.allDay ?? false) || full;
        // A full-day block dominates the label — and it must show the KIND of
        // the block that actually spans the day (the first such block, given
        // the sort), not whichever block happened to be processed last.
        const fullKind = prev?.fullKind ?? (full ? kind : undefined);
        dm.set(dayKey, {
          allDay,
          fullKind,
          label: allDay
            ? AVAILABILITY_LABELS[(fullKind ?? kind) as AvailabilityKind]
            : prev
              ? `${prev.label}, ${label}`
              : label,
          tooltip: prev ? `${prev.tooltip}\n${tooltip}` : tooltip,
        });
      }
    }
    return m;
  }, [availability]);

  const sevByShift = useMemo(() => {
    const m = new Map<string, "block" | "warn" | "info" | null>();
    for (const s of shifts) {
      if (s.confirm_status === "cancelled") continue;
      const w = computeWarnings(
        {
          id: s.id,
          employeeId: s.assigned_employee_id,
          classificationId: s.classification_id,
          startIso: s.start_at,
          endIso: s.end_at,
          confirmStatus: s.confirm_status,
        },
        ctx,
      );
      m.set(s.id, worstSeverity(w));
    }
    return m;
  }, [shifts, ctx]);

  function onDragEnd(e: DragEndEvent) {
    suppressClick.current = true;
    setTimeout(() => {
      suppressClick.current = false;
    }, 120);

    const { active, over } = e;
    if (!over) return;
    const shiftId = String(active.id);
    const shift = shifts.find((s) => s.id === shiftId);
    if (!shift) return;

    const { empId, dayKey } = decodeCell(String(over.id));
    const srcEmp = shift.assigned_employee_id ?? UNASSIGNED;
    const srcDay = awstDayKey(shift.start_at);
    const duplicate = dupKeyRef.current;
    if (!duplicate && empId === srcEmp && dayKey === srcDay) return;

    const newEmp = empId === UNASSIGNED ? null : empId;

    if (duplicate) {
      void (async () => {
        const r = await duplicateShift(shiftId, {
          targetDayKey: dayKey,
          assignedEmployeeId: newEmp,
        });
        if (r.error) toast.error(r.error);
        else {
          toast.success("Shift duplicated");
          router.refresh();
        }
      })();
      return;
    }

    const { start, end } = moveIsoRangeToDay(shift.start_at, shift.end_at, dayKey);
    const prev = shifts;
    setShifts((cur) =>
      cur.map((s) =>
        s.id === shiftId
          ? { ...s, assigned_employee_id: newEmp, start_at: start, end_at: end }
          : s,
      ),
    );

    void (async () => {
      let err: string | undefined;
      if (dayKey !== srcDay) {
        const r = await moveShift(shiftId, dayKey);
        if (r.error) err = r.error;
      }
      if (!err && empId !== srcEmp) {
        const r = await assignEmployee(shiftId, newEmp);
        if (r.error) err = r.error;
      }
      if (err) {
        setShifts(prev);
        toast.error(err);
      } else {
        router.refresh();
      }
    })();
  }

  function performDelete(shift: ScheduleShift, withAudit = false) {
    const prev = shifts;
    setShifts((cur) => cur.filter((s) => s.id !== shift.id));
    void (async () => {
      const r = await deleteShift(shift.id, { saveAudit: withAudit });
      if (r.error) {
        setShifts(prev);
        toast.error(r.error);
      } else {
        toast.success(
          withAudit ? "Shift deleted — history saved to the audit log" : "Shift deleted",
        );
        router.refresh();
      }
    })();
  }

  function requestDelete(shift: ScheduleShift) {
    if (shift.published_at) {
      setSaveAudit(true);
      setPendingDelete(shift);
    } else {
      performDelete(shift);
    }
  }

  const rows: { empId: string; label: string; employee?: ScheduleEmployee }[] = [
    { empId: UNASSIGNED, label: "Unassigned" },
    ...employees.map((e) => ({ empId: e.id, label: empLabel(e), employee: e })),
  ];

  const openChip = (s: ScheduleShift) => {
    if (suppressClick.current) return;
    onOpenShift(s);
  };

  return (
    <>
    <DndContext sensors={sensors} onDragEnd={onDragEnd}>
      <div className="overflow-x-hidden rounded-lg border bg-card">
        <div
          className="grid w-full text-xs [--crew-col:5.5rem] md:[--crew-col:13rem]"
          style={{
            gridTemplateColumns: `var(--crew-col) repeat(${days.length}, minmax(0, 1fr))`,
          }}
        >
          {/* Header */}
          <div className="border-b border-r bg-card p-2 font-semibold">
            Crew
          </div>
          {days.map((d) => (
            <div
              key={d.key}
              className={cn(
                "border-b p-1 text-center",
                d.weekend && "bg-muted/30",
                holidaySet.has(d.key) && "bg-warning/5",
                d.isToday && "bg-accent/40",
              )}
            >
              <div className="text-muted-foreground">{DOW[d.dow]}</div>
              <div className="font-semibold">{d.day}</div>
            </div>
          ))}

          {/* Rows */}
          {rows.map((row) => (
            <Fragment key={row.empId}>
              <div className="flex items-center gap-2 border-b border-r bg-card p-2 font-medium">
                {row.employee ? (
                  <CrewAvatar
                    name={row.label}
                    avatarUrl={row.employee.profile?.avatar_url}
                  />
                ) : null}
                <div className="min-w-0 flex-1">
                  {/* Full name at normal widths; initials when compressed. */}
                  <div className="hidden truncate md:block">{row.label}</div>
                  <div className="md:hidden">{nameInitials(row.label)}</div>
                  {/* Hours live under the name and are the first thing to go
                      when space runs out. Zero-hour fortnights stay silent. */}
                  {row.employee &&
                  fortnightHours &&
                  (fortnightHours.totals[row.empId] ?? []).some((m) => m > 0) ? (
                    <div
                      className="hidden truncate text-[10px] font-normal tabular-nums text-muted-foreground md:block"
                      title={fortnightHours.windows
                        .map(
                          (w, i) =>
                            `Fortnight ${formatWindowRange(w)}: ${minutesToHm(
                              fortnightHours.totals[row.empId]?.[i] ?? 0,
                            )} rostered`,
                        )
                        .join("\n")}
                    >
                      {fortnightHours.windows
                        .map((_, i) => fortnightHours.totals[row.empId]?.[i] ?? 0)
                        .filter((m) => m > 0)
                        .map((m) => minutesToWholeH(m))
                        .join(" · ")}
                    </div>
                  ) : null}
                </div>
              </div>
              {days.map((d) => {
                const cellShifts = buckets.get(row.empId)?.get(d.key) ?? [];
                return (
                  <DayCell
                    key={`${row.empId}-${d.key}`}
                    id={encodeCell(row.empId, d.key)}
                    isWeekend={d.weekend}
                    isHoliday={holidaySet.has(d.key)}
                    isToday={d.isToday}
                    unavailability={unavailByCell.get(row.empId)?.get(d.key)}
                    canManage={canManage}
                    onAdd={() =>
                      onAdd({
                        employeeId: row.empId === UNASSIGNED ? undefined : row.empId,
                        dayKey: d.key,
                      })
                    }
                  >
                    {cellShifts.map((s) => (
                      <ShiftChip
                        key={s.id}
                        shift={s}
                        warnSeverity={sevByShift.get(s.id) ?? null}
                        draggable={canManage && !s.locked}
                        onDelete={
                          canManage &&
                          !s.locked &&
                          s.start_at > new Date().toISOString()
                            ? () => requestDelete(s)
                            : undefined
                        }
                        onOpen={() => openChip(s)}
                      />
                    ))}
                  </DayCell>
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>
    </DndContext>

    <Dialog
      open={!!pendingDelete}
      onOpenChange={(o) => !o && setPendingDelete(null)}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete this published shift?</DialogTitle>
          <DialogDescription>
            This shift has been published and crew may have been notified.
            Deleting it removes it from the schedule and can&apos;t be undone.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="save-shift-audit"
            checked={saveAudit}
            onChange={(e) => setSaveAudit(e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          <Label htmlFor="save-shift-audit" className="cursor-pointer font-normal">
            Save this shift&apos;s details to the audit log
          </Label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setPendingDelete(null)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              const s = pendingDelete;
              setPendingDelete(null);
              if (s) performDelete(s, saveAudit);
            }}
          >
            Delete shift
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}

"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Check, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TimesheetStatusBadge } from "./timesheet-status-badge";
import {
  TimesheetActionDialog,
  type ActionMode,
  type ActionTarget,
} from "./timesheet-action-dialog";
import { AddTimesheetDialog } from "./add-timesheet-dialog";
import { formatAwstDate, formatAwstTime } from "@/lib/time/awst";
import { minutesToHm } from "@/lib/time/duration";
import { PAY_CATEGORY_SHORT, type PayCategory } from "@/lib/constants/payroll";
import {
  TIMESHEET_STATUS_LABELS,
  TIMESHEET_FINAL_STATUSES,
  type TimesheetStatus,
} from "@/lib/constants/timesheets";
import { approveTimesheets, confirmTimesheet } from "@/app/(admin)/admin/timesheets/actions";
import type { AdminTimesheet } from "@/lib/queries/timesheets";

const crewName = (t: AdminTimesheet) =>
  t.employee?.profile?.preferred_name || t.employee?.profile?.full_name || "—";

const BUCKETS: { key: PayCategory; col: keyof AdminTimesheet }[] = [
  { key: "ordinary", col: "ordinary_minutes" },
  { key: "overtime", col: "overtime_minutes" },
  { key: "saturday", col: "saturday_minutes" },
  { key: "sunday", col: "sunday_minutes" },
  { key: "public_holiday", col: "public_holiday_minutes" },
  { key: "toil", col: "toil_minutes" },
];

export function TimesheetsTable({
  timesheets,
  canManage,
  canEdit,
  locked,
  employees,
  events,
}: {
  timesheets: AdminTimesheet[];
  canManage: boolean;
  /** Managers + schedulers: manual entry and time amendments. */
  canEdit: boolean;
  locked: boolean;
  employees: { id: string; name: string }[];
  events: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | TimesheetStatus>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [addOpen, setAddOpen] = useState(false);
  const [dialog, setDialog] = useState<{ mode: ActionMode; target: ActionTarget } | null>(
    null,
  );

  const toTarget = (t: AdminTimesheet): ActionTarget => ({
    id: t.id,
    worked_minutes: t.worked_minutes,
    break_minutes: t.break_minutes,
    label: `${crewName(t)} · ${t.event?.name ?? (t.shift?.is_unscheduled ? "Unscheduled" : "")}`,
    clock_in_at: t.clock_entry?.clock_in_at ?? null,
    clock_out_at: t.clock_entry?.clock_out_at ?? null,
    shift_start_at: t.shift?.start_at ?? null,
    shift_end_at: t.shift?.end_at ?? null,
  });

  const statuses = useMemo(
    () => Array.from(new Set(timesheets.map((t) => t.status))),
    [timesheets],
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return timesheets.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        crewName(t).toLowerCase().includes(q) ||
        (t.event?.name ?? "").toLowerCase().includes(q)
      );
    });
  }, [timesheets, search, statusFilter]);

  const isFinal = (s: TimesheetStatus) => TIMESHEET_FINAL_STATUSES.includes(s);
  const selectable = rows.filter((t) => !isFinal(t.status));
  const allSelected = selectable.length > 0 && selectable.every((t) => selected.has(t.id));

  const toggleAll = () =>
    setSelected(allSelected ? new Set() : new Set(selectable.map((t) => t.id)));
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const approve = (ids: string[]) =>
    start(async () => {
      const res = await approveTimesheets(ids);
      if (res.error) toast.error(res.error);
      else {
        toast.success(`Approved ${res.count ?? ids.length}`);
        setSelected(new Set());
        router.refresh();
      }
    });

  const confirm = (id: string) =>
    start(async () => {
      const res = await confirmTimesheet(id);
      if (res.error) toast.error(res.error);
      else {
        toast.success("Confirmed");
        router.refresh();
      }
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search crew or event…"
            className="pl-8"
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
          <SelectTrigger className="w-[170px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {statuses.map((s) => (
              <SelectItem key={s} value={s}>
                {TIMESHEET_STATUS_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {canManage && selected.size > 0 && (
          <Button size="sm" disabled={pending} onClick={() => approve(Array.from(selected))}>
            <Check className="mr-1.5 h-4 w-4" /> Approve {selected.size}
          </Button>
        )}
        {canEdit && !locked && (
          <Button size="sm" variant="outline" onClick={() => setAddOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" /> Add timesheet
          </Button>
        )}
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              {canManage && !locked && (
                <TableHead className="w-10">
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={allSelected}
                    onChange={toggleAll}
                    className="h-4 w-4 accent-primary"
                  />
                </TableHead>
              )}
              <TableHead>Crew</TableHead>
              <TableHead>Event</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Scheduled</TableHead>
              <TableHead>Actual</TableHead>
              <TableHead className="text-right">Worked</TableHead>
              <TableHead>Hours</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={10} className="h-24 text-center text-sm text-muted-foreground">
                  No timesheets in this period.
                </TableCell>
              </TableRow>
            )}
            {rows.map((t) => {
              const final = isFinal(t.status);
              return (
                <TableRow key={t.id}>
                  {canManage && !locked && (
                    <TableCell>
                      {!final && (
                        <input
                          type="checkbox"
                          aria-label={`Select ${crewName(t)}`}
                          checked={selected.has(t.id)}
                          onChange={() => toggle(t.id)}
                          className="h-4 w-4 accent-primary"
                        />
                      )}
                    </TableCell>
                  )}
                  <TableCell className="font-medium">{crewName(t)}</TableCell>
                  <TableCell className="text-sm">
                    <span className="flex items-center gap-1.5">
                      <span>{t.event?.name ?? "—"}</span>
                      {t.shift?.is_unscheduled && (
                        <span className="shrink-0 rounded bg-warning/15 px-1.5 py-0.5 text-[10px] font-medium text-warning">
                          Unscheduled
                        </span>
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">
                    {t.shift ? formatAwstDate(t.shift.start_at) : "—"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                    {t.shift
                      ? `${formatAwstTime(t.shift.start_at)}–${formatAwstTime(t.shift.end_at)}`
                      : "—"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                    {t.clock_entry?.clock_in_at
                      ? `${formatAwstTime(t.clock_entry.clock_in_at)}–${
                          t.clock_entry.clock_out_at
                            ? formatAwstTime(t.clock_entry.clock_out_at)
                            : "…"
                        }`
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {minutesToHm(t.worked_minutes)}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {BUCKETS.filter((b) => (t[b.col] as number) > 0).map((b) => (
                        <span
                          key={b.key}
                          className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground"
                        >
                          {PAY_CATEGORY_SHORT[b.key]} {minutesToHm(t[b.col] as number)}
                        </span>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <TimesheetStatusBadge status={t.status} />
                  </TableCell>
                  <TableCell>
                    {(canManage || canEdit || !t.site_lead_confirmed_at) && !final && (
                      <DropdownMenu>
                        <DropdownMenuTrigger className="rounded p-1 hover:bg-muted">
                          <MoreHorizontal className="h-4 w-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {!t.site_lead_confirmed_at && (
                            <DropdownMenuItem onClick={() => confirm(t.id)}>
                              Confirm
                            </DropdownMenuItem>
                          )}
                          {canEdit && (
                            <DropdownMenuItem
                              onClick={() =>
                                setDialog({ mode: "amend", target: toTarget(t) })
                              }
                            >
                              Amend times…
                            </DropdownMenuItem>
                          )}
                          {canManage && (
                            <>
                              <DropdownMenuItem
                                onClick={() =>
                                  setDialog({ mode: "adjust", target: toTarget(t) })
                                }
                              >
                                Adjust…
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="text-destructive"
                                onClick={() =>
                                  setDialog({ mode: "reject", target: toTarget(t) })
                                }
                              >
                                Send back…
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <TimesheetActionDialog
        mode={dialog?.mode ?? null}
        target={dialog?.target ?? null}
        onClose={() => setDialog(null)}
      />
      <AddTimesheetDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        employees={employees}
        events={events}
      />
    </div>
  );
}

"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  Mail,
  Plus,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  SCHEDULE_VIEWS,
  SCHEDULE_VIEW_LABELS,
  type ScheduleView,
} from "@/lib/constants/shifts";
import {
  publishShifts,
  sendShiftConfirmations,
} from "@/app/(admin)/admin/schedule/actions";
import { formatScheduleConfirmations } from "@/lib/scheduling/confirmation";
import type { WarningCtx } from "@/lib/scheduling/conflicts";
import type {
  ScheduleShift,
  ScheduleEmployee,
  PublicHoliday,
  AvailabilityRow,
} from "@/lib/queries/schedule";
import type { RoleRates } from "@/lib/payroll/rates";
import type { FortnightHours } from "@/lib/scheduling/fortnight-hours";
import { MonthGrid } from "./month-grid";
import { DayView } from "./day-view";
import { UnfilledView } from "./unfilled-view";
import { YearView } from "./year-view";
import { CreateShiftDialog, type CreatePrefill } from "./create-shift-dialog";
import { EditShiftDialog } from "./edit-shift-dialog";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function ScheduleBoard({
  view,
  monthKey,
  eventId,
  shifts,
  employees,
  events,
  classifications,
  availability,
  holidays,
  roleRates,
  fortnightHours,
  canManage,
  canUnlock,
}: {
  view: ScheduleView;
  monthKey: string;
  eventId?: string;
  shifts: ScheduleShift[];
  employees: ScheduleEmployee[];
  events: { id: string; name: string; status: string }[];
  classifications: { id: string; name: string }[];
  availability: AvailabilityRow[];
  holidays: PublicHoliday[];
  roleRates: Record<string, RoleRates>;
  fortnightHours?: FortnightHours;
  canManage: boolean;
  canUnlock: boolean;
}) {
  const router = useRouter();
  const [publishing, startPublish] = useTransition();
  const [emailing, startEmail] = useTransition();
  const [createOpen, setCreateOpen] = useState(false);
  const [createPrefill, setCreatePrefill] = useState<CreatePrefill | undefined>();
  const [editShift, setEditShift] = useState<ScheduleShift | null>(null);

  const ctx: WarningCtx = useMemo(
    () => ({ shifts, employees, availability, holidays }),
    [shifts, employees, availability, holidays],
  );

  const unpublishedIds = useMemo(
    () =>
      shifts
        .filter((s) => s.confirm_status === "not_sent" && s.assigned_employee_id)
        .map((s) => s.id),
    [shifts],
  );

  const publishedAssigned = useMemo(
    () =>
      shifts.filter(
        (s) =>
          s.published_at &&
          s.assigned_employee_id &&
          s.confirm_status !== "cancelled",
      ),
    [shifts],
  );

  const [my, mm] = monthKey.split("-").map(Number);
  const monthLabel = `${MONTHS[mm - 1]} ${my}`;

  function go(next: { view?: ScheduleView; month?: string; eventId?: string | null }) {
    const p = new URLSearchParams();
    p.set("view", next.view ?? view);
    p.set("month", next.month ?? monthKey);
    const ev = next.eventId === null ? undefined : (next.eventId ?? eventId);
    if (ev) p.set("eventId", ev);
    router.push(`/admin/schedule?${p.toString()}`);
  }

  function stepMonth(delta: number) {
    const d = new Date(Date.UTC(my, mm - 1 + delta, 1));
    go({ month: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}` });
  }

  // The month nav steps by year while the year view is active.
  const periodLabel = view === "year" ? String(my) : monthLabel;
  function step(delta: number) {
    if (view === "year") {
      go({ month: `${my + delta}-${String(mm).padStart(2, "0")}` });
    } else {
      stepMonth(delta);
    }
  }

  function publishAll() {
    if (!unpublishedIds.length) {
      toast.info("Nothing to publish");
      return;
    }
    startPublish(async () => {
      const res = await publishShifts(unpublishedIds);
      if (res.error) toast.error(res.error);
      else {
        toast.success(`Published ${res.count ?? 0} shift(s)`);
        router.refresh();
      }
    });
  }

  function copyConfirmations() {
    const text = formatScheduleConfirmations(shifts, { publishedOnly: true });
    if (!text) {
      toast.info("No published shifts to copy");
      return;
    }
    navigator.clipboard.writeText(text).then(
      () => toast.success("Confirmations copied"),
      () => toast.error("Couldn't copy to clipboard"),
    );
  }

  function emailConfirmations() {
    if (!publishedAssigned.length) {
      toast.info("No published shifts to email");
      return;
    }
    const crewCount = new Set(
      publishedAssigned.map((s) => s.assigned_employee_id),
    ).size;
    if (
      !window.confirm(
        `Email shift confirmations to ${crewCount} crew member${crewCount === 1 ? "" : "s"} for this month's published shifts?`,
      )
    )
      return;
    startEmail(async () => {
      const res = await sendShiftConfirmations(
        publishedAssigned.map((s) => s.id),
      );
      if (res.error) {
        toast.error(res.error);
        return;
      }
      const bits = [`Sent ${res.sent ?? 0}`];
      if (res.failed) bits.push(`${res.failed} failed`);
      if (res.skipped) bits.push(`${res.skipped} skipped (no email)`);
      toast.success(`${bits.join(" · ")} confirmation email(s)`);
    });
  }

  const openCreate = (prefill?: CreatePrefill) => {
    setCreatePrefill(prefill);
    setCreateOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Schedule</h1>
          <p className="text-sm text-muted-foreground">
            Month‑by‑team‑member roster · drag to move, hold Shift to duplicate · AWST.
          </p>
        </div>
        {canManage && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={publishAll}
              disabled={publishing || !unpublishedIds.length}
            >
              <Send className="mr-2 h-4 w-4" />
              Publish{unpublishedIds.length ? ` (${unpublishedIds.length})` : ""}
            </Button>
            <Button variant="outline" onClick={copyConfirmations}>
              <ClipboardCopy className="mr-2 h-4 w-4" />
              Copy confirmations
            </Button>
            <Button
              variant="outline"
              onClick={emailConfirmations}
              disabled={emailing}
            >
              <Mail className="mr-2 h-4 w-4" />
              Email confirmations
            </Button>
            <Button onClick={() => openCreate(undefined)}>
              <Plus className="mr-2 h-4 w-4" />
              New shift
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* View switch */}
          <div className="inline-flex rounded-lg border p-0.5">
            {SCHEDULE_VIEWS.map((v) => (
              <button
                key={v}
                onClick={() => go({ view: v })}
                className={cn(
                  "rounded-md px-3 py-1 text-sm font-medium transition-colors",
                  v === view
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {SCHEDULE_VIEW_LABELS[v]}
              </button>
            ))}
          </div>

          {/* Month nav */}
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={() => step(-1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-36 text-center text-sm font-medium">
              {periodLabel}
            </span>
            <Button variant="ghost" size="icon" onClick={() => step(1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Event filter */}
        <Select
          value={eventId ?? "all"}
          onValueChange={(v) => go({ eventId: v === "all" ? null : v })}
        >
          <SelectTrigger className="w-auto min-w-44 max-w-64 gap-2 rounded-full border-input bg-card px-3 shadow-sm">
            <CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All events</SelectItem>
            {events.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {view === "month" && (
        <MonthGrid
          monthKey={monthKey}
          shifts={shifts}
          employees={employees}
          fortnightHours={fortnightHours}
          holidays={holidays}
          availability={availability}
          ctx={ctx}
          canManage={canManage}
          onOpenShift={setEditShift}
          onAdd={openCreate}
        />
      )}
      {view === "day" && (
        <DayView
          shifts={shifts}
          defaultDay={`${monthKey}-01`}
          onOpenShift={setEditShift}
        />
      )}
      {view === "unfilled" && (
        <UnfilledView
          shifts={shifts}
          employees={employees}
          canManage={canManage}
          onOpenShift={setEditShift}
        />
      )}
      {view === "year" && (
        <YearView
          year={my}
          shifts={shifts}
          holidays={holidays}
          roleRates={roleRates}
          onOpenMonth={(mk) => go({ view: "month", month: mk })}
        />
      )}

      {canManage && (
        <>
          <CreateShiftDialog
            open={createOpen}
            onOpenChange={setCreateOpen}
            prefill={createPrefill}
            events={events}
            employees={employees}
            classifications={classifications}
            ctx={ctx}
          />
          <EditShiftDialog
            open={!!editShift}
            onOpenChange={(o) => !o && setEditShift(null)}
            shift={editShift}
            events={events}
            employees={employees}
            classifications={classifications}
            ctx={ctx}
            canUnlock={canUnlock}
          />
        </>
      )}
    </div>
  );
}

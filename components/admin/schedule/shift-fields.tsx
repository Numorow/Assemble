"use client";

import { useMemo } from "react";
import { AlertTriangle, Info, Ban } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { awstLocalInputToIso } from "@/lib/time/awst";
import {
  computeWarnings,
  type WarningCtx,
  type ShiftWarning,
} from "@/lib/scheduling/conflicts";
import type { ShiftInput } from "@/lib/constants/shifts";
import type { ScheduleEmployee } from "@/lib/queries/schedule";

export type ShiftFormState = {
  eventId: string;
  assignedEmployeeId: string; // "none" = unfilled
  classificationId: string; // "none" = unset
  startLocal: string;
  endLocal: string;
  breakMinutes: string;
  location: string;
  reportTo: string;
  notes: string;
};

export const EMPTY_SHIFT: ShiftFormState = {
  eventId: "",
  assignedEmployeeId: "none",
  classificationId: "none",
  startLocal: "",
  endLocal: "",
  breakMinutes: "0",
  location: "",
  reportTo: "",
  notes: "",
};

export function toShiftInput(form: ShiftFormState): ShiftInput {
  return {
    eventId: form.eventId,
    assignedEmployeeId:
      form.assignedEmployeeId === "none" ? "" : form.assignedEmployeeId,
    classificationId:
      form.classificationId === "none" ? "" : form.classificationId,
    startLocal: form.startLocal,
    endLocal: form.endLocal,
    breakMinutes: Number(form.breakMinutes) || 0,
    location: form.location,
    reportTo: form.reportTo,
    notes: form.notes,
  };
}

function empName(e: ScheduleEmployee) {
  return e.profile?.preferred_name || e.profile?.full_name || "Unnamed";
}

const inputCls =
  "flex min-h-16 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50";

const WARN_ICON = { block: Ban, warn: AlertTriangle, info: Info };
const WARN_CLS = {
  block: "text-destructive",
  warn: "text-warning",
  info: "text-muted-foreground",
};

export function ShiftFields({
  form,
  set,
  events,
  employees,
  classifications,
  ctx,
  disabled,
  lockEvent,
  excludeShiftId,
}: {
  form: ShiftFormState;
  set: (patch: Partial<ShiftFormState>) => void;
  events: { id: string; name: string }[];
  employees: ScheduleEmployee[];
  classifications: { id: string; name: string }[];
  ctx: WarningCtx;
  disabled?: boolean;
  lockEvent?: boolean;
  excludeShiftId?: string;
}) {
  const warnings: ShiftWarning[] = useMemo(() => {
    if (!form.startLocal || !form.endLocal) return [];
    try {
      return computeWarnings(
        {
          id: excludeShiftId,
          employeeId:
            form.assignedEmployeeId === "none" ? null : form.assignedEmployeeId,
          classificationId:
            form.classificationId === "none" ? null : form.classificationId,
          startIso: awstLocalInputToIso(form.startLocal),
          endIso: awstLocalInputToIso(form.endLocal),
        },
        ctx,
      );
    } catch {
      return [];
    }
  }, [form, ctx, excludeShiftId]);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Event</Label>
        <Select
          value={form.eventId}
          onValueChange={(v) => set({ eventId: v })}
          disabled={disabled || lockEvent}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select event" />
          </SelectTrigger>
          <SelectContent>
            {events.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Employee</Label>
          <Select
            value={form.assignedEmployeeId}
            onValueChange={(v) => set({ assignedEmployeeId: v })}
            disabled={disabled}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Unfilled</SelectItem>
              {employees.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {empName(e)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Role / classification</Label>
          <Select
            value={form.classificationId}
            onValueChange={(v) => set({ classificationId: v })}
            disabled={disabled}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Not set</SelectItem>
              {classifications.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="sh-start">Start (AWST)</Label>
          <Input
            id="sh-start"
            type="datetime-local"
            value={form.startLocal}
            onChange={(e) => set({ startLocal: e.target.value })}
            disabled={disabled}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="sh-end">End (AWST)</Label>
          <Input
            id="sh-end"
            type="datetime-local"
            value={form.endLocal}
            onChange={(e) => set({ endLocal: e.target.value })}
            disabled={disabled}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="sh-break">Break (mins)</Label>
          <Input
            id="sh-break"
            type="number"
            min={0}
            value={form.breakMinutes}
            onChange={(e) => set({ breakMinutes: e.target.value })}
            disabled={disabled}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="sh-loc">Location</Label>
          <Input
            id="sh-loc"
            value={form.location}
            onChange={(e) => set({ location: e.target.value })}
            disabled={disabled}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="sh-report">Report to</Label>
        <Input
          id="sh-report"
          value={form.reportTo}
          onChange={(e) => set({ reportTo: e.target.value })}
          disabled={disabled}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="sh-notes">Notes</Label>
        <textarea
          id="sh-notes"
          className={inputCls}
          value={form.notes}
          onChange={(e) => set({ notes: e.target.value })}
          disabled={disabled}
        />
      </div>

      {warnings.length > 0 && (
        <div className="space-y-1.5 rounded-lg border bg-muted/40 p-3">
          {warnings.map((w, i) => {
            const Icon = WARN_ICON[w.severity];
            return (
              <div
                key={i}
                className={cn("flex items-center gap-2 text-xs", WARN_CLS[w.severity])}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {w.message}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

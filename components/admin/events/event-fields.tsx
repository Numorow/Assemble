"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  EVENT_STATUSES,
  EVENT_STATUS_LABELS,
  type EventStatus,
} from "@/lib/constants/events";

export type EventFormState = {
  name: string;
  clientName: string;
  venueName: string;
  address: string;
  startDate: string;
  endDate: string;
  bumpInAt: string;
  bumpOutAt: string;
  projectManagerId: string; // "none" sentinel for unset
  siteLeadId: string; // "none" sentinel for unset
  jobNumber: string;
  status: EventStatus;
  notes: string;
};

export const EMPTY_EVENT: EventFormState = {
  name: "",
  clientName: "",
  venueName: "",
  address: "",
  startDate: "",
  endDate: "",
  bumpInAt: "",
  bumpOutAt: "",
  projectManagerId: "none",
  siteLeadId: "none",
  jobNumber: "",
  status: "draft",
  notes: "",
};

const inputCls =
  "flex min-h-16 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

export function EventFields({
  form,
  set,
  staff,
  disabled,
  showStatus,
}: {
  form: EventFormState;
  set: (patch: Partial<EventFormState>) => void;
  staff: { id: string; full_name: string | null; email: string | null }[];
  disabled?: boolean;
  showStatus?: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="ev-name">Event name</Label>
        <Input
          id="ev-name"
          value={form.name}
          onChange={(e) => set({ name: e.target.value })}
          required
          disabled={disabled}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="ev-client">Client</Label>
          <Input
            id="ev-client"
            value={form.clientName}
            onChange={(e) => set({ clientName: e.target.value })}
            disabled={disabled}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ev-venue">Venue</Label>
          <Input
            id="ev-venue"
            value={form.venueName}
            onChange={(e) => set({ venueName: e.target.value })}
            disabled={disabled}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="ev-address">Address</Label>
        <Input
          id="ev-address"
          value={form.address}
          onChange={(e) => set({ address: e.target.value })}
          disabled={disabled}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="ev-start">Start date</Label>
          <Input
            id="ev-start"
            type="date"
            value={form.startDate}
            onChange={(e) => set({ startDate: e.target.value })}
            disabled={disabled}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ev-end">End date</Label>
          <Input
            id="ev-end"
            type="date"
            value={form.endDate}
            onChange={(e) => set({ endDate: e.target.value })}
            disabled={disabled}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ev-bumpin">Bump-in</Label>
          <Input
            id="ev-bumpin"
            type="datetime-local"
            value={form.bumpInAt}
            onChange={(e) => set({ bumpInAt: e.target.value })}
            disabled={disabled}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ev-bumpout">Bump-out</Label>
          <Input
            id="ev-bumpout"
            type="datetime-local"
            value={form.bumpOutAt}
            onChange={(e) => set({ bumpOutAt: e.target.value })}
            disabled={disabled}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Project manager</Label>
          <Select
            value={form.projectManagerId}
            onValueChange={(v) => set({ projectManagerId: v })}
            disabled={disabled}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Unassigned</SelectItem>
              {staff.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.full_name || s.email || "—"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Site lead</Label>
          <Select
            value={form.siteLeadId}
            onValueChange={(v) => set({ siteLeadId: v })}
            disabled={disabled}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Unassigned</SelectItem>
              {staff.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.full_name || s.email || "—"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="ev-job">Job number</Label>
          <Input
            id="ev-job"
            value={form.jobNumber}
            onChange={(e) => set({ jobNumber: e.target.value })}
            disabled={disabled}
          />
        </div>
        {showStatus && (
          <div className="space-y-2">
            <Label>Status</Label>
            <Select
              value={form.status}
              onValueChange={(v) => set({ status: v as EventStatus })}
              disabled={disabled}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EVENT_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {EVENT_STATUS_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="ev-notes">Notes</Label>
        <textarea
          id="ev-notes"
          className={inputCls}
          value={form.notes}
          onChange={(e) => set({ notes: e.target.value })}
          disabled={disabled}
        />
      </div>
    </div>
  );
}

/** Maps form state to the server action input (sentinels → empty). */
export function toEventInput(form: EventFormState) {
  return {
    name: form.name,
    clientName: form.clientName,
    venueName: form.venueName,
    address: form.address,
    startDate: form.startDate,
    endDate: form.endDate,
    bumpInAt: form.bumpInAt,
    bumpOutAt: form.bumpOutAt,
    projectManagerId: form.projectManagerId === "none" ? "" : form.projectManagerId,
    siteLeadId: form.siteLeadId === "none" ? "" : form.siteLeadId,
    jobNumber: form.jobNumber,
    status: form.status,
    notes: form.notes,
  };
}

"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { updateEvent } from "@/app/(admin)/admin/events/actions";
import {
  EventFields,
  toEventInput,
  type EventFormState,
} from "./event-fields";
import type { EventDetail } from "@/lib/queries/events";

function dtLocal(iso: string | null): string {
  if (!iso) return "";
  // ISO -> "YYYY-MM-DDTHH:MM" for datetime-local inputs.
  return iso.slice(0, 16);
}

export function EditEventForm({
  event,
  staff,
  canManage,
}: {
  event: EventDetail;
  staff: { id: string; full_name: string | null; email: string | null }[];
  canManage: boolean;
}) {
  const [pending, start] = useTransition();
  const [form, setForm] = useState<EventFormState>({
    name: event.name,
    clientName: event.client_name ?? "",
    venueName: event.venue_name ?? "",
    address: event.address ?? "",
    startDate: event.start_date ?? "",
    endDate: event.end_date ?? "",
    bumpInAt: dtLocal(event.bump_in_at),
    bumpOutAt: dtLocal(event.bump_out_at),
    projectManagerId: event.project_manager_id ?? "none",
    siteLeadId: event.site_lead_id ?? "none",
    jobNumber: event.job_number ?? "",
    status: event.status,
    notes: event.notes ?? "",
  });

  const set = (patch: Partial<EventFormState>) =>
    setForm((f) => ({ ...f, ...patch }));

  function save(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await updateEvent(event.id, toEventInput(form));
      if (res.error) toast.error(res.error);
      else toast.success("Event updated");
    });
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <EventFields
        form={form}
        set={set}
        staff={staff}
        showStatus
        disabled={!canManage || pending}
      />
      {canManage && (
        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save changes
          </Button>
        </div>
      )}
    </form>
  );
}

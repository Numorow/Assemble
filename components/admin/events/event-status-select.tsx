"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateEventStatus } from "@/app/(admin)/admin/events/actions";
import {
  EVENT_STATUSES,
  EVENT_STATUS_LABELS,
  type EventStatus,
} from "@/lib/constants/events";

export function EventStatusSelect({
  eventId,
  status,
}: {
  eventId: string;
  status: EventStatus;
}) {
  const [pending, start] = useTransition();
  const [value, setValue] = useState<EventStatus>(status);

  // Reflect server changes after revalidation.
  useEffect(() => setValue(status), [status]);

  return (
    <Select
      value={value}
      disabled={pending}
      onValueChange={(v) => {
        const next = v as EventStatus;
        const prev = value;
        setValue(next); // optimistic
        start(async () => {
          const res = await updateEventStatus(eventId, next);
          if (res.error) {
            setValue(prev); // revert on failure
            toast.error(res.error);
          } else {
            toast.success("Status updated");
          }
        });
      }}
    >
      <SelectTrigger className="h-8 w-44">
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
  );
}

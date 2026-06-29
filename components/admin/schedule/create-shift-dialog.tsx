"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { createShift } from "@/app/(admin)/admin/schedule/actions";
import {
  ShiftFields,
  EMPTY_SHIFT,
  toShiftInput,
  type ShiftFormState,
} from "./shift-fields";
import type { WarningCtx } from "@/lib/scheduling/conflicts";
import type { ScheduleEmployee } from "@/lib/queries/schedule";

export type CreatePrefill = {
  eventId?: string;
  employeeId?: string;
  dayKey?: string;
};

export function CreateShiftDialog({
  open,
  onOpenChange,
  prefill,
  events,
  employees,
  classifications,
  ctx,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  prefill?: CreatePrefill;
  events: { id: string; name: string }[];
  employees: ScheduleEmployee[];
  classifications: { id: string; name: string }[];
  ctx: WarningCtx;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [form, setForm] = useState<ShiftFormState>(EMPTY_SHIFT);
  const set = (patch: Partial<ShiftFormState>) =>
    setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    if (!open) return;
    const day = prefill?.dayKey;
    setForm({
      ...EMPTY_SHIFT,
      eventId: prefill?.eventId ?? (events.length === 1 ? events[0].id : ""),
      assignedEmployeeId: prefill?.employeeId ?? "none",
      startLocal: day ? `${day}T08:00` : "",
      endLocal: day ? `${day}T16:00` : "",
    });
  }, [open, prefill, events]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.eventId) {
      toast.error("Select an event");
      return;
    }
    if (!form.startLocal || !form.endLocal) {
      toast.error("Set a start and end time");
      return;
    }
    start(async () => {
      const res = await createShift(toShiftInput(form));
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Shift created");
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>New shift</DialogTitle>
            <DialogDescription>
              Assigning crew adds them to the event&apos;s site chat.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <ShiftFields
              form={form}
              set={set}
              events={events}
              employees={employees}
              classifications={classifications}
              ctx={ctx}
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create shift
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { createEvent } from "@/app/(admin)/admin/events/actions";
import {
  EventFields,
  EMPTY_EVENT,
  toEventInput,
  type EventFormState,
} from "./event-fields";

export function CreateEventDialog({
  staff,
}: {
  staff: { id: string; full_name: string | null; email: string | null }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [form, setForm] = useState<EventFormState>(EMPTY_EVENT);

  const set = (patch: Partial<EventFormState>) =>
    setForm((f) => ({ ...f, ...patch }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Event name is required");
      return;
    }
    start(async () => {
      const res = await createEvent(toEventInput(form));
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Event created — site chat ready");
      setOpen(false);
      setForm(EMPTY_EVENT);
      if (res.id) router.push(`/admin/events/${res.id}`);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setForm(EMPTY_EVENT);
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <CalendarPlus className="mr-2 h-4 w-4" />
          New event
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>New event / job site</DialogTitle>
            <DialogDescription>
              Creating an event automatically spins up its site chat.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <EventFields form={form} set={set} staff={staff} showStatus />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create event
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

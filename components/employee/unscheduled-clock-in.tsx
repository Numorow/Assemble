"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Clock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getCoords } from "@/lib/geo/coords";
import { clockInUnscheduled } from "@/app/(employee)/app/actions";

const NO_EVENT = "none";

/** Clock in without a rostered shift — records an unscheduled shift,
 *  optionally attributed to one of the currently live/published events. */
export function UnscheduledClockIn({
  events,
}: {
  events: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [eventId, setEventId] = useState(NO_EVENT);
  const [pending, start] = useTransition();

  const confirm = () =>
    start(async () => {
      const coords = await getCoords();
      const res = await clockInUnscheduled({
        eventId: eventId === NO_EVENT ? undefined : eventId,
        ...coords,
        userAgent:
          typeof navigator !== "undefined" ? navigator.userAgent : undefined,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Clocked in — unscheduled shift started");
      setOpen(false);
      setEventId(NO_EVENT);
      router.refresh();
    });

  return (
    <>
      <Button
        variant="outline"
        className="w-full"
        onClick={() => setOpen(true)}
      >
        <Clock className="mr-2 h-4 w-4" /> Clock in without a shift
      </Button>

      <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Clock in — unscheduled</DialogTitle>
            <DialogDescription>
              This records an unscheduled shift starting now. Pick the event
              you&apos;re working on, or general work.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label>Event</Label>
            <Select value={eventId} onValueChange={setEventId} disabled={pending}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_EVENT}>General work — no event</SelectItem>
                {events.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={pending} onClick={confirm}>
              {pending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Clock className="mr-2 h-4 w-4" />
              )}
              Clock in now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

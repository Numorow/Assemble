"use client";

import { useState, useTransition } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createManualTimesheet } from "@/app/(admin)/admin/timesheets/actions";

const NO_EVENT = "none";

/** Manually record hours for any crew member — creates an unscheduled shift
 *  plus a completed clock entry; the timesheet is generated automatically. */
export function AddTimesheetDialog({
  open,
  onOpenChange,
  employees,
  events,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  employees: { id: string; name: string }[];
  events: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [employeeId, setEmployeeId] = useState("");
  const [eventId, setEventId] = useState(NO_EVENT);
  const [dateKey, setDateKey] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [breakMins, setBreakMins] = useState("0");
  const [reason, setReason] = useState("");

  const reset = () => {
    setEmployeeId("");
    setEventId(NO_EVENT);
    setDateKey("");
    setStartTime("09:00");
    setEndTime("17:00");
    setBreakMins("0");
    setReason("");
  };

  const submit = () =>
    start(async () => {
      if (!employeeId) {
        toast.error("Pick a crew member");
        return;
      }
      if (!dateKey || !startTime || !endTime) {
        toast.error("Date, start and end times are required");
        return;
      }
      if (!reason.trim()) {
        toast.error("A reason is required");
        return;
      }
      const res = await createManualTimesheet({
        employeeId,
        eventId: eventId === NO_EVENT ? undefined : eventId,
        dateKey,
        startTime,
        endTime,
        breakMinutes: Number(breakMins) || 0,
        reason,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Timesheet added");
      reset();
      onOpenChange(false);
      router.refresh();
    });

  return (
    <Dialog open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add timesheet</DialogTitle>
          <DialogDescription>
            Manually record worked hours. This creates an unscheduled shift and
            a generated timesheet — times are AWST. If the end time is at or
            before the start, it&apos;s treated as an overnight shift.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Crew member</Label>
            <Select value={employeeId} onValueChange={setEmployeeId} disabled={pending}>
              <SelectTrigger>
                <SelectValue placeholder="Select crew" />
              </SelectTrigger>
              <SelectContent>
                {employees.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Event (optional)</Label>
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

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="mts-date">Date</Label>
              <Input
                id="mts-date"
                type="date"
                value={dateKey}
                disabled={pending}
                onChange={(e) => setDateKey(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mts-break">Break (mins)</Label>
              <Input
                id="mts-break"
                type="number"
                min={0}
                value={breakMins}
                disabled={pending}
                onChange={(e) => setBreakMins(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mts-start">Start</Label>
              <Input
                id="mts-start"
                type="time"
                value={startTime}
                disabled={pending}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mts-end">End</Label>
              <Input
                id="mts-end"
                type="time"
                value={endTime}
                disabled={pending}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mts-reason">Reason</Label>
            <Input
              id="mts-reason"
              value={reason}
              disabled={pending}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Required — recorded in the audit log"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={pending} onClick={submit}>
            {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Add timesheet
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

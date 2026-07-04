"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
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
import { minutesToHm } from "@/lib/time/duration";
import { isoToAwstLocalInput } from "@/lib/time/awst";
import {
  adjustTimesheet,
  amendTimesheet,
  rejectTimesheet,
} from "@/app/(admin)/admin/timesheets/actions";

export type ActionTarget = {
  id: string;
  worked_minutes: number;
  break_minutes: number;
  label: string;
  /** Actual clock times (fall back to the shift's rostered times). */
  clock_in_at?: string | null;
  clock_out_at?: string | null;
  shift_start_at?: string | null;
  shift_end_at?: string | null;
};

export type ActionMode = "adjust" | "amend" | "reject";

export function TimesheetActionDialog({
  mode,
  target,
  onClose,
}: {
  mode: ActionMode | null;
  target: ActionTarget | null;
  onClose: () => void;
}) {
  const open = mode !== null && target !== null;
  const [worked, setWorked] = useState("0");
  const [brk, setBrk] = useState("0");
  const [clockIn, setClockIn] = useState("");
  const [clockOut, setClockOut] = useState("");
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  useEffect(() => {
    if (target) {
      setWorked(String(target.worked_minutes));
      setBrk(String(target.break_minutes));
      const inIso = target.clock_in_at ?? target.shift_start_at;
      const outIso = target.clock_out_at ?? target.shift_end_at;
      setClockIn(inIso ? isoToAwstLocalInput(inIso) : "");
      setClockOut(outIso ? isoToAwstLocalInput(outIso) : "");
      setReason("");
    }
  }, [target]);

  const submit = () =>
    start(async () => {
      if (!reason.trim()) {
        toast.error("A reason is required");
        return;
      }
      const res =
        mode === "adjust"
          ? await adjustTimesheet(target!.id, {
              workedMinutes: Number(worked),
              breakMinutes: Number(brk),
              reason,
            })
          : mode === "amend"
            ? await amendTimesheet(target!.id, {
                clockInLocal: clockIn,
                clockOutLocal: clockOut,
                breakMinutes: Number(brk) || 0,
                reason,
              })
            : await rejectTimesheet(target!.id, reason);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(
        mode === "adjust"
          ? "Timesheet adjusted"
          : mode === "amend"
            ? "Timesheet amended"
            : "Timesheet sent back",
      );
      onClose();
      router.refresh();
    });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {mode === "adjust"
              ? "Adjust timesheet"
              : mode === "amend"
                ? "Amend times"
                : "Send back timesheet"}
          </DialogTitle>
          <DialogDescription>
            {target?.label}
            {mode === "amend" ? " · times are AWST" : ""}
          </DialogDescription>
        </DialogHeader>

        {mode === "adjust" && (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ts-worked">Worked (minutes)</Label>
              <Input
                id="ts-worked"
                type="number"
                min={0}
                value={worked}
                onChange={(e) => setWorked(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">= {minutesToHm(Number(worked) || 0)}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ts-break">Break (minutes)</Label>
              <Input
                id="ts-break"
                type="number"
                min={0}
                value={brk}
                onChange={(e) => setBrk(e.target.value)}
              />
            </div>
          </div>
        )}

        {mode === "amend" && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ts-in">Clock in</Label>
                <Input
                  id="ts-in"
                  type="datetime-local"
                  value={clockIn}
                  onChange={(e) => setClockIn(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ts-out">Clock out</Label>
                <Input
                  id="ts-out"
                  type="datetime-local"
                  value={clockOut}
                  onChange={(e) => setClockOut(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ts-break2">Break (minutes)</Label>
              <Input
                id="ts-break2"
                type="number"
                min={0}
                value={brk}
                onChange={(e) => setBrk(e.target.value)}
              />
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="ts-reason">Reason</Label>
          <Input
            id="ts-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Required — recorded in the audit log"
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button
            onClick={submit}
            disabled={pending}
            variant={mode === "reject" ? "destructive" : "default"}
          >
            {mode === "adjust"
              ? "Save adjustment"
              : mode === "amend"
                ? "Save times"
                : "Send back"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

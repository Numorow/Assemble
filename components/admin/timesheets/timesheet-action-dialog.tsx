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
import { adjustTimesheet, rejectTimesheet } from "@/app/(admin)/admin/timesheets/actions";

export type ActionTarget = {
  id: string;
  worked_minutes: number;
  break_minutes: number;
  label: string;
};

export function TimesheetActionDialog({
  mode,
  target,
  onClose,
}: {
  mode: "adjust" | "reject" | null;
  target: ActionTarget | null;
  onClose: () => void;
}) {
  const open = mode !== null && target !== null;
  const [worked, setWorked] = useState("0");
  const [brk, setBrk] = useState("0");
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  useEffect(() => {
    if (target) {
      setWorked(String(target.worked_minutes));
      setBrk(String(target.break_minutes));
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
          : await rejectTimesheet(target!.id, reason);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(mode === "adjust" ? "Timesheet adjusted" : "Timesheet sent back");
      onClose();
      router.refresh();
    });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === "adjust" ? "Adjust timesheet" : "Send back timesheet"}</DialogTitle>
          <DialogDescription>{target?.label}</DialogDescription>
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
            {mode === "adjust" ? "Save adjustment" : "Send back"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

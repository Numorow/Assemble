"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Loader2,
  Lock,
  Unlock,
  Copy,
  ClipboardCopy,
  Trash2,
  XCircle,
} from "lucide-react";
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
import { Label } from "@/components/ui/label";
import {
  updateShift,
  duplicateShift,
  setLock,
  cancelShift,
  deleteDraftShift,
  deleteShift,
} from "@/app/(admin)/admin/schedule/actions";
import { isoToAwstLocalInput } from "@/lib/time/awst";
import { formatShiftConfirmation } from "@/lib/scheduling/confirmation";
import {
  ShiftFields,
  EMPTY_SHIFT,
  toShiftInput,
  type ShiftFormState,
} from "./shift-fields";
import type { WarningCtx } from "@/lib/scheduling/conflicts";
import type { ScheduleEmployee, ScheduleShift } from "@/lib/queries/schedule";

export function EditShiftDialog({
  open,
  onOpenChange,
  shift,
  events,
  employees,
  classifications,
  ctx,
  canUnlock,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  shift: ScheduleShift | null;
  events: { id: string; name: string }[];
  employees: ScheduleEmployee[];
  classifications: { id: string; name: string }[];
  ctx: WarningCtx;
  canUnlock: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [form, setForm] = useState<ShiftFormState>(EMPTY_SHIFT);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [saveAudit, setSaveAudit] = useState(true);
  const set = (patch: Partial<ShiftFormState>) =>
    setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    if (open) {
      setConfirmingDelete(false);
      setSaveAudit(true);
    }
    if (open && shift) {
      setForm({
        eventId: shift.event_id ?? "",
        assignedEmployeeId: shift.assigned_employee_id ?? "none",
        classificationId: shift.classification_id ?? "none",
        startLocal: isoToAwstLocalInput(shift.start_at),
        endLocal: isoToAwstLocalInput(shift.end_at),
        breakMinutes: String(shift.break_minutes),
        location: shift.location ?? "",
        reportTo: shift.report_to ?? "",
        notes: shift.notes ?? "",
      });
    }
  }, [open, shift]);

  if (!shift) return null;
  const locked = shift.locked;
  const editable = !locked || canUnlock;

  const act = (
    fn: () => Promise<{ ok?: boolean; error?: string }>,
    opts: { close?: boolean; msg?: string } = {},
  ) =>
    start(async () => {
      const res = await fn();
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      if (opts.msg) toast.success(opts.msg);
      if (opts.close) onOpenChange(false);
      router.refresh();
    });

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!shift) return;
    act(() => updateShift(shift.id, toShiftInput(form)), {
      close: true,
      msg: "Shift updated",
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <form onSubmit={save}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Edit shift {locked && <Lock className="h-4 w-4 text-muted-foreground" />}
            </DialogTitle>
            <DialogDescription>
              {locked && !canUnlock
                ? "This shift is locked. Ask an admin to unlock it to edit."
                : "Times are in AWST."}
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
              disabled={!editable}
              lockEvent
              excludeShiftId={shift.id}
            />
          </div>

          <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {(canUnlock || !locked) && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  onClick={() =>
                    act(() => setLock(shift.id, !locked), {
                      msg: locked ? "Unlocked" : "Locked",
                    })
                  }
                >
                  {locked ? (
                    <Unlock className="mr-1.5 h-3.5 w-3.5" />
                  ) : (
                    <Lock className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  {locked ? "Unlock" : "Lock"}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() =>
                  act(() => duplicateShift(shift.id), {
                    close: true,
                    msg: "Shift duplicated",
                  })
                }
              >
                <Copy className="mr-1.5 h-3.5 w-3.5" />
                Duplicate
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      formatShiftConfirmation(shift),
                    );
                    toast.success("Confirmation copied");
                  } catch {
                    toast.error("Couldn't copy to clipboard");
                  }
                }}
              >
                <ClipboardCopy className="mr-1.5 h-3.5 w-3.5" />
                Copy text
              </Button>
              {shift.published_at ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-destructive"
                    disabled={pending || !editable}
                    onClick={() =>
                      act(() => cancelShift(shift.id), {
                        close: true,
                        msg: "Shift cancelled",
                      })
                    }
                  >
                    <XCircle className="mr-1.5 h-3.5 w-3.5" />
                    Cancel
                  </Button>
                  {shift.start_at > new Date().toISOString() && (
                    <Button
                      type="button"
                      variant={confirmingDelete ? "destructive" : "outline"}
                      size="sm"
                      className={confirmingDelete ? undefined : "text-destructive"}
                      disabled={pending || !editable}
                      onClick={() => {
                        if (!confirmingDelete) {
                          setConfirmingDelete(true);
                          return;
                        }
                        act(
                          () => deleteShift(shift.id, { saveAudit }),
                          {
                            close: true,
                            msg: saveAudit
                              ? "Shift deleted — history saved to the audit log"
                              : "Shift deleted",
                          },
                        );
                      }}
                    >
                      <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                      {confirmingDelete ? "Confirm delete" : "Delete"}
                    </Button>
                  )}
                </>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-destructive"
                  disabled={pending || !editable}
                  onClick={() =>
                    act(() => deleteDraftShift(shift.id), {
                      close: true,
                      msg: "Shift deleted",
                    })
                  }
                >
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                  Delete
                </Button>
              )}
            </div>
            {confirmingDelete && (
              <div className="flex w-full items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-2">
                <input
                  type="checkbox"
                  id="edit-save-shift-audit"
                  checked={saveAudit}
                  onChange={(e) => setSaveAudit(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                <Label
                  htmlFor="edit-save-shift-audit"
                  className="cursor-pointer text-xs font-normal"
                >
                  Save this shift&apos;s details to the audit log before deleting
                </Label>
              </div>
            )}
            <Button type="submit" disabled={pending || !editable}>
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useEffect, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { deleteHitlist, updateHitlist } from "@/lib/actions/hitlists";
import type { HitlistSummary } from "@/lib/queries/hitlists-shared";
import { HITLIST_NAME_MAX } from "@/lib/constants/hitlists";
import { personName } from "./names";

export type StaffOption = { id: string; full_name: string | null; email: string | null };

const inputCls =
  "flex min-h-16 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50";

export function HitlistSettingsSheet({
  hitlist,
  staff,
  isAdmin,
  open,
  onOpenChange,
  onChange,
  onDeleted,
}: {
  hitlist: HitlistSummary;
  staff: StaffOption[];
  isAdmin: boolean;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onChange: (patch: Partial<HitlistSummary>) => void;
  onDeleted: () => void;
}) {
  const [name, setName] = useState(hitlist.name);
  const [description, setDescription] = useState(hitlist.description ?? "");
  const [supervisorId, setSupervisorId] = useState(hitlist.supervisor_id ?? "none");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!open) return;
    setName(hitlist.name);
    setDescription(hitlist.description ?? "");
    setSupervisorId(hitlist.supervisor_id ?? "none");
    setConfirmDelete(false);
  }, [open, hitlist]);

  // The current supervisor may not be in the staff list the caller can see
  // (a crew-side site lead, say) — keep them selectable.
  const options: StaffOption[] =
    hitlist.supervisor && !staff.some((s) => s.id === hitlist.supervisor?.id)
      ? [{ id: hitlist.supervisor.id, full_name: personName(hitlist.supervisor), email: null }, ...staff]
      : staff;

  function save(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) {
      toast.error("Give the list a name");
      return;
    }
    start(async () => {
      const nextSupervisor = supervisorId === "none" ? null : supervisorId;
      const res = await updateHitlist(hitlist.id, {
        name: n,
        description: description.trim() || null,
        supervisorId: nextSupervisor,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      const sup = nextSupervisor ? options.find((s) => s.id === nextSupervisor) : null;
      onChange({
        name: n,
        description: description.trim() || null,
        supervisor_id: nextSupervisor,
        supervisor: sup ? { id: sup.id, full_name: sup.full_name, preferred_name: null } : null,
      });
      toast.success("Saved");
      onOpenChange(false);
    });
  }

  function setStatus(status: "open" | "closed") {
    start(async () => {
      const res = await updateHitlist(hitlist.id, { status });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      onChange({ status, closed_at: status === "closed" ? new Date().toISOString() : null });
      toast.success(status === "closed" ? "List closed" : "List reopened");
      onOpenChange(false);
    });
  }

  function remove() {
    start(async () => {
      const res = await deleteHitlist(hitlist.id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("List deleted");
      onOpenChange(false);
      onDeleted();
    });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl p-4 pb-safe"
      >
        <SheetHeader className="text-left">
          <SheetTitle>List settings</SheetTitle>
          <SheetDescription>Name, supervisor, and whether the list is open.</SheetDescription>
        </SheetHeader>
        <form onSubmit={save} className="space-y-4 py-4">
          <div className="space-y-1.5">
            <Label htmlFor="hl-name">Name</Label>
            <Input
              id="hl-name"
              value={name}
              maxLength={HITLIST_NAME_MAX}
              onChange={(e) => setName(e.target.value)}
              className="h-10"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="hl-desc">Description</Label>
            <textarea
              id="hl-desc"
              value={description}
              maxLength={1000}
              onChange={(e) => setDescription(e.target.value)}
              className={inputCls}
              placeholder="Optional. What this list covers."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="hl-supervisor">Supervisor</Label>
            <Select value={supervisorId} onValueChange={setSupervisorId}>
              <SelectTrigger id="hl-supervisor" className="h-10">
                <SelectValue placeholder="None" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {options.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.full_name ?? s.email ?? "Unnamed"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Gets a notification each time a task is ticked off, along with the admins.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save
            </Button>
            {hitlist.status === "open" ? (
              <Button type="button" variant="outline" disabled={pending} onClick={() => setStatus("closed")}>
                Close list
              </Button>
            ) : (
              <Button type="button" variant="outline" disabled={pending} onClick={() => setStatus("open")}>
                Reopen list
              </Button>
            )}
            {isAdmin && !confirmDelete && (
              <Button
                type="button"
                variant="ghost"
                className="ml-auto text-destructive hover:text-destructive"
                disabled={pending}
                onClick={() => setConfirmDelete(true)}
              >
                Delete
              </Button>
            )}
          </div>
          {confirmDelete && (
            <div className="flex items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
              <span>Delete this list, its tasks and photos? This can&apos;t be undone.</span>
              <div className="flex shrink-0 gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                  Keep
                </Button>
                <Button type="button" size="sm" variant="destructive" onClick={remove} disabled={pending}>
                  Delete
                </Button>
              </div>
            </div>
          )}
        </form>
      </SheetContent>
    </Sheet>
  );
}

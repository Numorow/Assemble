"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { ROLE_LABELS, type AssignableRole } from "@/lib/constants/roles";
import { upgradeUserRole } from "@/app/(admin)/admin/employees/actions";

const TIER_OPTIONS: { value: AssignableRole; label: string }[] = [
  { value: "employee", label: "Crew (no admin access)" },
  { value: "scheduler", label: ROLE_LABELS.scheduler },
  { value: "admin", label: ROLE_LABELS.admin },
];

export function RoleUpgradeControl({
  employeeId,
  targetProfileId,
  currentRoles,
  isSelf,
}: {
  employeeId: string;
  targetProfileId: string;
  currentRoles: string[];
  isSelf: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [pendingRole, setPendingRole] = useState<AssignableRole | null>(null);

  const current: AssignableRole = currentRoles.includes("admin")
    ? "admin"
    : currentRoles.includes("scheduler")
      ? "scheduler"
      : "employee";

  if (isSelf) {
    return (
      <div className="flex items-center gap-1.5">
        <Badge variant="outline">{ROLE_LABELS[current]}</Badge>
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <ShieldAlert className="h-3 w-3" /> Can&apos;t change your own role
        </span>
      </div>
    );
  }

  function onSelectChange(next: string) {
    const newRole = next as AssignableRole;
    if (newRole === current) return;
    setPendingRole(newRole);
  }

  function confirmChange() {
    if (!pendingRole) return;
    const label = TIER_OPTIONS.find((t) => t.value === pendingRole)?.label ?? pendingRole;
    startTransition(async () => {
      const res = await upgradeUserRole({
        employeeId,
        targetProfileId,
        newRole: pendingRole,
      });
      setPendingRole(null);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Role updated to ${label}`);
      router.refresh();
    });
  }

  const pendingLabel = pendingRole
    ? (TIER_OPTIONS.find((t) => t.value === pendingRole)?.label ?? pendingRole)
    : "";

  return (
    <>
      <Select value={current} onValueChange={onSelectChange} disabled={pending}>
        <SelectTrigger className="h-7 w-[170px] text-xs">
          {pending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <SelectValue />
          )}
        </SelectTrigger>
        <SelectContent>
          {TIER_OPTIONS.map((t) => (
            <SelectItem key={t.value} value={t.value}>
              {t.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Dialog
        open={pendingRole !== null}
        onOpenChange={(open) => !open && setPendingRole(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change access tier?</DialogTitle>
            <DialogDescription>
              This changes their access tier to &quot;{pendingLabel}&quot;. They&apos;ll
              see the change next time they load the app.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setPendingRole(null)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button onClick={confirmChange} disabled={pending}>
              {pending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

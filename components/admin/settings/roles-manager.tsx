"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DollarSign, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  createRole,
  updateRole,
  setRoleActive,
  deleteRole,
  updateRoleRates,
} from "@/app/(admin)/admin/settings/actions";
import type { RoleRow } from "@/lib/queries/settings";
import { ROLE_COLORS } from "@/lib/constants/role-colors";
import { RatesDialog } from "@/components/admin/settings/rates-dialog";

/** Swatch grid for choosing (or clearing) a role's schedule colour. */
function ColorPicker({
  value,
  onChange,
  disabled,
}: {
  value: string | null;
  onChange: (v: string | null) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange(null)}
        title="No colour"
        className={cn(
          "grid h-6 w-6 place-items-center rounded-full border text-muted-foreground",
          value == null ? "ring-2 ring-ring ring-offset-1" : "",
        )}
      >
        <X className="h-3.5 w-3.5" />
      </button>
      {ROLE_COLORS.map((c) => (
        <button
          key={c.value}
          type="button"
          disabled={disabled}
          onClick={() => onChange(c.value)}
          title={c.name}
          style={{ backgroundColor: c.value }}
          className={cn(
            "h-6 w-6 rounded-full border border-black/10",
            value === c.value ? "ring-2 ring-ring ring-offset-1" : "",
          )}
        />
      ))}
    </div>
  );
}

export function RolesManager({
  roles,
  canManage,
}: {
  roles: RoleRow[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editing, setEditing] = useState<RoleRow | null>(null);
  const [editingRates, setEditingRates] = useState<RoleRow | null>(null);

  function run(
    fn: () => Promise<{ ok?: boolean; error?: string }>,
    msg: string,
    after?: () => void,
  ) {
    start(async () => {
      const res = await fn();
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(msg);
      after?.();
      router.refresh();
    });
  }

  function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }
    run(() => createRole({ name, description }), "Role added", () => {
      setName("");
      setDescription("");
    });
  }

  return (
    <div className="space-y-6">
      {canManage && (
        <form
          onSubmit={add}
          className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4"
        >
          <div className="space-y-2">
            <Label htmlFor="role-name">New role</Label>
            <Input
              id="role-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rigger"
              disabled={pending}
              className="w-48"
            />
          </div>
          <div className="min-w-48 flex-1 space-y-2">
            <Label htmlFor="role-desc">Description (optional)</Label>
            <Input
              id="role-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={pending}
            />
          </div>
          <Button type="submit" disabled={pending}>
            {pending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Plus className="mr-2 h-4 w-4" />
            )}
            Add role
          </Button>
        </form>
      )}

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Role</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Status</TableHead>
              {canManage && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {roles.length ? (
              roles.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">
                    <span className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full border border-black/10"
                        style={{ backgroundColor: r.color ?? "transparent" }}
                        title={r.color ? "Schedule colour" : "No colour"}
                      />
                      {r.name}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {r.description ?? "—"}
                  </TableCell>
                  <TableCell>
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                        r.active
                          ? "bg-success/10 text-success"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {r.active ? "Active" : "Inactive"}
                    </span>
                  </TableCell>
                  {canManage && (
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={pending}
                          onClick={() => setEditingRates(r)}
                        >
                          <DollarSign className="mr-1.5 h-3.5 w-3.5" />
                          Rates
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={pending}
                          onClick={() => setEditing(r)}
                        >
                          <Pencil className="mr-1.5 h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={pending}
                          onClick={() =>
                            run(
                              () => setRoleActive(r.id, !r.active),
                              r.active ? "Deactivated" : "Activated",
                            )
                          }
                        >
                          {r.active ? "Deactivate" : "Activate"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          disabled={pending}
                          onClick={() => {
                            if (
                              window.confirm(
                                `Delete role "${r.name}"? This can't be undone.`,
                              )
                            )
                              run(() => deleteRole(r.id), "Role deleted");
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={canManage ? 4 : 3}
                  className="h-24 text-center text-sm text-muted-foreground"
                >
                  No roles yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <EditRoleDialog
        role={editing}
        pending={pending}
        onClose={() => setEditing(null)}
        onSave={(patch) => {
          if (!editing) return;
          run(() => updateRole(editing.id, patch), "Role updated", () =>
            setEditing(null),
          );
        }}
      />

      <RatesDialog
        role={editingRates}
        pending={pending}
        onClose={() => setEditingRates(null)}
        onSave={(patch) => {
          if (!editingRates) return;
          run(() => updateRoleRates(editingRates.id, patch), "Rates updated", () =>
            setEditingRates(null),
          );
        }}
      />
    </div>
  );
}

function EditRoleDialog({
  role,
  pending,
  onClose,
  onSave,
}: {
  role: RoleRow | null;
  pending: boolean;
  onClose: () => void;
  onSave: (patch: {
    name: string;
    description: string | null;
    color: string | null;
  }) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState<string | null>(null);

  useEffect(() => {
    if (role) {
      setName(role.name);
      setDescription(role.description ?? "");
      setColor(role.color);
    }
  }, [role]);

  return (
    <Dialog open={!!role} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit role</DialogTitle>
          <DialogDescription>
            Rename the role, update its description, or set its schedule colour.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="edit-role-name">Name</Label>
            <Input
              id="edit-role-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={pending}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-role-desc">Description</Label>
            <Input
              id="edit-role-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={pending}
            />
          </div>
          <div className="space-y-2">
            <Label>Schedule colour</Label>
            <ColorPicker value={color} onChange={setColor} disabled={pending} />
            <p className="text-xs text-muted-foreground">
              Shows as a colour bar on this role&apos;s shift boxes in the schedule.
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button
            onClick={() =>
              onSave({ name, description: description.trim() || null, color })
            }
            disabled={pending || !name.trim()}
          >
            {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

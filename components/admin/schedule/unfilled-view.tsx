"use client";

import { useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { assignEmployee } from "@/app/(admin)/admin/schedule/actions";
import { formatAwstDate, formatAwstTime } from "@/lib/time/awst";
import type { ScheduleShift, ScheduleEmployee } from "@/lib/queries/schedule";

function empName(e: ScheduleEmployee) {
  return e.profile?.preferred_name || e.profile?.full_name || "Unnamed";
}

export function UnfilledView({
  shifts,
  employees,
  canManage,
  onOpenShift,
}: {
  shifts: ScheduleShift[];
  employees: ScheduleEmployee[];
  canManage: boolean;
  onOpenShift: (s: ScheduleShift) => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const rows = useMemo(
    () =>
      shifts
        .filter((s) => !s.assigned_employee_id && s.confirm_status !== "cancelled")
        .sort((a, b) => a.start_at.localeCompare(b.start_at)),
    [shifts],
  );

  function assign(id: string, empId: string) {
    start(async () => {
      const r = await assignEmployee(id, empId);
      if (r.error) toast.error(r.error);
      else {
        toast.success("Assigned");
        router.refresh();
      }
    });
  }

  return (
    <div className="rounded-lg border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Event</TableHead>
            <TableHead>Date</TableHead>
            <TableHead>Time</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Location</TableHead>
            {canManage && <TableHead>Assign</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length ? (
            rows.map((s) => (
              <TableRow key={s.id}>
                <TableCell
                  className="cursor-pointer font-medium"
                  onClick={() => onOpenShift(s)}
                >
                  {s.event?.name ?? "—"}
                </TableCell>
                <TableCell>{formatAwstDate(s.start_at)}</TableCell>
                <TableCell>
                  {formatAwstTime(s.start_at)}–{formatAwstTime(s.end_at)}
                </TableCell>
                <TableCell>{s.classification?.name ?? "—"}</TableCell>
                <TableCell>{s.location ?? "—"}</TableCell>
                {canManage && (
                  <TableCell>
                    <Select
                      disabled={pending}
                      onValueChange={(v) => assign(s.id, v)}
                    >
                      <SelectTrigger className="h-8 w-40">
                        <SelectValue placeholder="Assign…" />
                      </SelectTrigger>
                      <SelectContent>
                        {employees.map((e) => (
                          <SelectItem key={e.id} value={e.id}>
                            {empName(e)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                )}
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell
                colSpan={canManage ? 6 : 5}
                className="h-24 text-center text-sm text-muted-foreground"
              >
                No unfilled shifts in this range. 🎉
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

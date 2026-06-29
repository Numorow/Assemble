"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmBadge, ClockBadge } from "./shift-status-badges";
import { CreateShiftDialog } from "./create-shift-dialog";
import { EditShiftDialog } from "./edit-shift-dialog";
import { formatAwstDate, formatAwstTime } from "@/lib/time/awst";
import type { ScheduleShift, ScheduleEmployee } from "@/lib/queries/schedule";
import type { WarningCtx } from "@/lib/scheduling/conflicts";

function empName(s: ScheduleShift) {
  return (
    s.employee?.profile?.preferred_name ||
    s.employee?.profile?.full_name ||
    (s.assigned_employee_id ? "Crew" : "Unfilled")
  );
}

export function EventRoster({
  eventId,
  eventName,
  shifts,
  employees,
  classifications,
  canManage,
  canUnlock,
}: {
  eventId: string;
  eventName: string;
  shifts: ScheduleShift[];
  employees: ScheduleEmployee[];
  classifications: { id: string; name: string }[];
  canManage: boolean;
  canUnlock: boolean;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [editShift, setEditShift] = useState<ScheduleShift | null>(null);
  const ctx: WarningCtx = { shifts, employees, availability: [], holidays: [] };
  const events = [{ id: eventId, name: eventName }];

  return (
    <div className="space-y-3">
      {canManage && (
        <div className="flex justify-end">
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            New shift
          </Button>
        </div>
      )}
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Time</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Employee</TableHead>
              <TableHead>Confirm</TableHead>
              <TableHead>Clock</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shifts.length ? (
              shifts.map((s) => (
                <TableRow
                  key={s.id}
                  className="cursor-pointer"
                  onClick={() => setEditShift(s)}
                >
                  <TableCell>{formatAwstDate(s.start_at)}</TableCell>
                  <TableCell>
                    {formatAwstTime(s.start_at)}–{formatAwstTime(s.end_at)}
                  </TableCell>
                  <TableCell>{s.classification?.name ?? "—"}</TableCell>
                  <TableCell className="font-medium">{empName(s)}</TableCell>
                  <TableCell>
                    <ConfirmBadge status={s.confirm_status} />
                  </TableCell>
                  <TableCell>
                    <ClockBadge status={s.clock_status} />
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="h-24 text-center text-sm text-muted-foreground"
                >
                  No shifts yet for this event.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {canManage && (
        <>
          <CreateShiftDialog
            open={createOpen}
            onOpenChange={setCreateOpen}
            prefill={{ eventId }}
            events={events}
            employees={employees}
            classifications={classifications}
            ctx={ctx}
          />
          <EditShiftDialog
            open={!!editShift}
            onOpenChange={(o) => !o && setEditShift(null)}
            shift={editShift}
            events={events}
            employees={employees}
            classifications={classifications}
            ctx={ctx}
            canUnlock={canUnlock}
          />
        </>
      )}
    </div>
  );
}

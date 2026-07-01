"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmBadge, ClockBadge } from "./shift-status-badges";
import { CrewAvatar } from "./crew-avatar";
import { awstDayKey, formatAwstTime } from "@/lib/time/awst";
import { cn } from "@/lib/utils";
import { getShiftGlow, SHIFT_GLOW_ROW_CLASSES } from "@/lib/constants/shifts";
import type { ScheduleShift } from "@/lib/queries/schedule";

function empName(s: ScheduleShift) {
  return (
    s.employee?.profile?.preferred_name ||
    s.employee?.profile?.full_name ||
    (s.assigned_employee_id ? "Crew" : "Unfilled")
  );
}

export function DayView({
  shifts,
  defaultDay,
  onOpenShift,
}: {
  shifts: ScheduleShift[];
  defaultDay: string;
  onOpenShift: (s: ScheduleShift) => void;
}) {
  const [day, setDay] = useState(defaultDay);
  const rows = useMemo(
    () =>
      shifts
        .filter((s) => awstDayKey(s.start_at) === day)
        .sort((a, b) => a.start_at.localeCompare(b.start_at)),
    [shifts, day],
  );

  return (
    <div className="space-y-3">
      <Input
        type="date"
        value={day}
        onChange={(e) => setDay(e.target.value)}
        className="w-44"
      />
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Event</TableHead>
              <TableHead>Time</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Confirm</TableHead>
              <TableHead>Clock</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length ? (
              rows.map((s) => {
                const glow = getShiftGlow(s);
                return (
                <TableRow
                  key={s.id}
                  className="cursor-pointer"
                  onClick={() => onOpenShift(s)}
                >
                  <TableCell
                    className={cn(
                      "font-medium",
                      glow && SHIFT_GLOW_ROW_CLASSES[glow],
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <CrewAvatar
                        name={empName(s)}
                        avatarUrl={s.employee?.profile?.avatar_url}
                      />
                      {empName(s)}
                    </span>
                  </TableCell>
                  <TableCell>{s.event?.name ?? "—"}</TableCell>
                  <TableCell>
                    {formatAwstTime(s.start_at)}–{formatAwstTime(s.end_at)}
                  </TableCell>
                  <TableCell>{s.classification?.name ?? "—"}</TableCell>
                  <TableCell>
                    <ConfirmBadge status={s.confirm_status} />
                  </TableCell>
                  <TableCell>
                    <ClockBadge status={s.clock_status} />
                  </TableCell>
                </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="h-24 text-center text-sm text-muted-foreground"
                >
                  No shifts on this day.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

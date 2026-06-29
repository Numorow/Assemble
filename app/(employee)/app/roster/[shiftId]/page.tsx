import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ChevronLeft,
  CalendarDays,
  Clock3,
  MapPin,
  UserCog,
  Coffee,
  FileText,
  Building2,
  MessageSquare,
} from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { getMyShift, getEventRoomId } from "@/lib/queries/employee";
import { isClockable, isActionableConfirm } from "@/lib/scheduling/shift-view";
import { formatAwstDate, formatAwstTime } from "@/lib/time/awst";
import { minutesToHm, scheduledMinutes } from "@/lib/time/duration";
import { EVENT_STATUS_LABELS } from "@/lib/constants/events";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ConfirmBadge,
  ClockBadge,
} from "@/components/admin/schedule/shift-status-badges";
import { ShiftResponse } from "@/components/employee/shift-response";
import { ClockControls } from "@/components/employee/clock-controls";
import { AddToCalendar } from "@/components/employee/add-to-calendar";

export const metadata = { title: "Shift" };

export default async function ShiftDetailPage({
  params,
}: {
  params: { shiftId: string };
}) {
  const user = await getSessionUser();
  if (!user?.employeeId) notFound();

  const shift = await getMyShift(params.shiftId, user.employeeId);
  if (!shift) notFound();

  const nowIso = new Date().toISOString();
  const roomId = shift.event ? await getEventRoomId(shift.event.id) : null;
  const clockable = isClockable(shift, nowIso);
  const actionable = isActionableConfirm(shift.confirm_status);

  return (
    <div className="space-y-4 py-3">
      <Link
        href="/app/roster"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> Roster
      </Link>

      <div>
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-xl font-bold tracking-tight">
            {shift.event?.name ?? "Shift"}
          </h1>
          <ConfirmBadge status={shift.confirm_status} />
        </div>
        {shift.event && (
          <p className="mt-0.5 text-sm text-muted-foreground">
            {EVENT_STATUS_LABELS[
              shift.event.status as keyof typeof EVENT_STATUS_LABELS
            ] ?? shift.event.status}
          </p>
        )}
      </div>

      {/* When + where */}
      <Card>
        <CardContent className="space-y-3 p-4">
          <Row icon={CalendarDays} label={formatAwstDate(shift.start_at)} />
          <Row
            icon={Clock3}
            label={`${formatAwstTime(shift.start_at)} – ${formatAwstTime(shift.end_at)}`}
            sub={`${minutesToHm(scheduledMinutes(shift.start_at, shift.end_at, shift.break_minutes))} paid${
              shift.break_minutes ? ` · ${shift.break_minutes}m break` : ""
            }`}
          />
          {shift.classification && (
            <Row icon={UserCog} label="Role" sub={shift.classification.name} />
          )}
          {(shift.event?.venue_name || shift.event?.address) && (
            <Row
              icon={Building2}
              label={shift.event.venue_name ?? "Venue"}
              sub={shift.event.address ?? undefined}
            />
          )}
          {shift.location && (
            <Row icon={MapPin} label="Where to go" sub={shift.location} />
          )}
          {shift.report_to && (
            <Row icon={UserCog} label="Report to" sub={shift.report_to} />
          )}
          {shift.break_minutes > 0 && (
            <Row icon={Coffee} label="Break" sub={`${shift.break_minutes} minutes`} />
          )}
          {shift.notes && (
            <Row icon={FileText} label="Site notes" sub={shift.notes} />
          )}
        </CardContent>
      </Card>

      {/* Accept / decline */}
      <Card>
        <CardContent className="space-y-3 p-4">
          <p className="text-sm font-semibold">
            {actionable ? "Can you make this shift?" : "Your response"}
          </p>
          <ShiftResponse shiftId={shift.id} status={shift.confirm_status} />
        </CardContent>
      </Card>

      {/* Clock in/out */}
      {clockable && shift.confirm_status !== "declined" && (
        <Card>
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Time clock</p>
              <ClockBadge status={shift.clock_status} />
            </div>
            <ClockControls
              shiftId={shift.id}
              clockStatus={shift.clock_status}
              entry={shift.clock_entry}
            />
          </CardContent>
        </Card>
      )}

      {/* Quick actions */}
      <div className="space-y-2">
        {roomId && (
          <Button asChild variant="outline" className="w-full">
            <Link href={`/app/chat/${roomId}`}>
              <MessageSquare className="mr-2 h-4 w-4" /> Open event chat
            </Link>
          </Button>
        )}
        <AddToCalendar
          title={shift.event?.name ?? "Shift"}
          start={shift.start_at}
          end={shift.end_at}
          location={shift.location ?? shift.event?.address}
          description={shift.notes}
        />
      </div>
    </div>
  );
}

function Row({
  icon: Icon,
  label,
  sub,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  sub?: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
}

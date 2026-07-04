"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  addDaysToDayKey,
  awstDayKey,
  awstLocalInputToIso,
  awstWallClock,
  formatAwstDate,
  formatAwstTime,
} from "@/lib/time/awst";
import {
  AVAILABILITY_KINDS,
  AVAILABILITY_LABELS,
  AVAILABILITY_STYLES,
  type AvailabilityKind,
} from "@/lib/constants/availability";
import {
  addAvailability,
  updateAvailability,
  deleteAvailability,
} from "@/app/(employee)/app/actions";
import type { AvailabilityBlock } from "@/lib/queries/employee";

const DEFAULT_KIND: AvailabilityKind = "unavailable";

const pad = (n: number) => String(n).padStart(2, "0");

/** All-day blocks are stored as AWST midnight → next-day AWST midnight. */
function isAllDayBlock(b: { start_at: string; end_at: string }): boolean {
  const s = awstWallClock(b.start_at);
  const e = awstWallClock(b.end_at);
  return s.hh === 0 && s.mm === 0 && e.hh === 0 && e.mm === 0;
}

export function AvailabilityManager({ blocks }: { blocks: AvailabilityBlock[] }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [kind, setKind] = useState<AvailabilityKind>(DEFAULT_KIND);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [allDay, setAllDay] = useState(true);
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("17:00");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  const resetForm = () => {
    setEditingId(null);
    setKind(DEFAULT_KIND);
    setFromDate("");
    setToDate("");
    setAllDay(true);
    setStartTime("08:00");
    setEndTime("17:00");
    setNote("");
  };

  const openAdd = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEdit = (b: AvailabilityBlock) => {
    setEditingId(b.id);
    setKind(b.kind as AvailabilityKind);
    setNote(b.note ?? "");
    const startDay = awstDayKey(b.start_at);
    setFromDate(startDay);
    if (isAllDayBlock(b)) {
      setAllDay(true);
      // exclusive next-midnight end → inclusive last day
      setToDate(addDaysToDayKey(awstDayKey(b.end_at), -1));
      setStartTime("08:00");
      setEndTime("17:00");
    } else {
      setAllDay(false);
      setToDate(awstDayKey(b.end_at));
      const s = awstWallClock(b.start_at);
      const e = awstWallClock(b.end_at);
      setStartTime(`${pad(s.hh)}:${pad(s.mm)}`);
      setEndTime(`${pad(e.hh)}:${pad(e.mm)}`);
    }
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    resetForm();
  };

  const onFromDateChange = (v: string) => {
    setFromDate(v);
    // keep the range valid: "to" follows "from" until set to a later day
    if (!toDate || toDate < v) setToDate(v);
  };

  const submit = () =>
    start(async () => {
      if (!fromDate || !toDate) {
        toast.error("Pick the date(s)");
        return;
      }
      const startLocal = allDay
        ? `${fromDate}T00:00`
        : `${fromDate}T${startTime || "00:00"}`;
      const endLocal = allDay
        ? `${addDaysToDayKey(toDate, 1)}T00:00`
        : `${toDate}T${endTime || "00:00"}`;
      if (
        new Date(awstLocalInputToIso(startLocal)) >=
        new Date(awstLocalInputToIso(endLocal))
      ) {
        toast.error("End must be after start");
        return;
      }
      const input = { startLocal, endLocal, kind, note };
      const res = editingId
        ? await updateAvailability(editingId, input)
        : await addAvailability(input);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(editingId ? "Availability updated" : "Availability added");
      closeForm();
      router.refresh();
    });

  const remove = (id: string) =>
    start(async () => {
      const res = await deleteAvailability(id);
      if (res.error) toast.error(res.error);
      else router.refresh();
    });

  return (
    <div className="space-y-3">
      {blocks.length === 0 && !formOpen && (
        <p className="text-sm text-muted-foreground">
          No availability set. Let the team know when you can&apos;t work.
        </p>
      )}

      {blocks.map((b) => {
        const k = b.kind as AvailabilityKind;
        const allDayBlock = isAllDayBlock(b);
        const lastDay = allDayBlock
          ? awstLocalInputToIso(`${addDaysToDayKey(awstDayKey(b.end_at), -1)}T00:00`)
          : b.end_at;
        return (
          <div key={b.id} className="flex items-start gap-2 rounded-lg border p-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-medium",
                    AVAILABILITY_STYLES[k] ?? "bg-muted text-muted-foreground",
                  )}
                >
                  {AVAILABILITY_LABELS[k] ?? b.kind}
                </span>
              </div>
              <p className="mt-1 text-sm">
                {allDayBlock ? (
                  formatAwstDate(lastDay) === formatAwstDate(b.start_at) ? (
                    <>{formatAwstDate(b.start_at)} · All day</>
                  ) : (
                    <>
                      {formatAwstDate(b.start_at)} – {formatAwstDate(lastDay)} · All day
                    </>
                  )
                ) : (
                  <>
                    {formatAwstDate(b.start_at)} {formatAwstTime(b.start_at)} –{" "}
                    {formatAwstDate(b.end_at) === formatAwstDate(b.start_at)
                      ? formatAwstTime(b.end_at)
                      : `${formatAwstDate(b.end_at)} ${formatAwstTime(b.end_at)}`}
                  </>
                )}
              </p>
              {b.note && <p className="text-xs text-muted-foreground">{b.note}</p>}
            </div>
            <button
              type="button"
              onClick={() => openEdit(b)}
              disabled={pending}
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
              aria-label="Edit"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => remove(b.id)}
              disabled={pending}
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-50"
              aria-label="Remove"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}

      {formOpen ? (
        <div className="space-y-3 rounded-lg border p-3">
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={kind} onValueChange={(v) => setKind(v as AvailabilityKind)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AVAILABILITY_KINDS.map((kk) => (
                  <SelectItem key={kk} value={kk}>
                    {AVAILABILITY_LABELS[kk]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="av-from">From</Label>
              <Input
                id="av-from"
                type="date"
                value={fromDate}
                onChange={(e) => onFromDateChange(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="av-to">To</Label>
              <Input
                id="av-to"
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(e) => setToDate(e.target.value)}
              />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-md border px-3 py-2">
            <Label htmlFor="av-allday" className="cursor-pointer">
              All day
            </Label>
            <Switch id="av-allday" checked={allDay} onCheckedChange={setAllDay} />
          </div>
          {!allDay && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="av-start">Start time</Label>
                <Input
                  id="av-start"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="av-end">End time</Label>
                <Input
                  id="av-end"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="avn">Note (optional)</Label>
            <Input
              id="avn"
              value={note}
              maxLength={200}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. away until midday"
            />
          </div>
          <div className="flex gap-2">
            <Button onClick={submit} disabled={pending} className="flex-1">
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingId ? "Save changes" : "Add"}
            </Button>
            <Button variant="outline" onClick={closeForm} disabled={pending}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="outline" className="w-full" onClick={openAdd}>
          <Plus className="mr-2 h-4 w-4" /> Add availability
        </Button>
      )}
    </div>
  );
}

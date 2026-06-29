"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Clock, Coffee, Play, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { minutesToHm, workedMinutes } from "@/lib/time/duration";
import { clockAction, type ClockActionKind } from "@/app/(employee)/app/actions";
import type { ClockStatus } from "@/lib/constants/shifts";
import type { ClockEntry } from "@/lib/queries/employee";

/** Best-effort geolocation; resolves to {} if denied/unavailable/slow. */
function getCoords(): Promise<{ lat?: number; lng?: number }> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation)
      return resolve({});
    const done = (v: { lat?: number; lng?: number }) => resolve(v);
    const t = setTimeout(() => done({}), 6000);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(t);
        done({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        clearTimeout(t);
        done({});
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 },
    );
  });
}

export function ClockControls({
  shiftId,
  clockStatus,
  entry,
}: {
  shiftId: string;
  clockStatus: ClockStatus;
  entry: ClockEntry | null;
}) {
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");
  const router = useRouter();

  // Live-ticking worked time while clocked in / on break.
  const [, setTick] = useState(0);
  useEffect(() => {
    if (clockStatus !== "clocked_in" && clockStatus !== "on_break") return;
    const i = setInterval(() => setTick((n) => n + 1), 30000);
    return () => clearInterval(i);
  }, [clockStatus]);

  const run = (action: ClockActionKind) =>
    start(async () => {
      const coords =
        action === "clock_in" || action === "clock_out"
          ? await getCoords()
          : {};
      const res = await clockAction(shiftId, action, {
        ...coords,
        note: action === "clock_out" ? note.trim() || undefined : undefined,
        userAgent:
          typeof navigator !== "undefined" ? navigator.userAgent : undefined,
      });
      if (res.error) toast.error(res.error);
      else {
        toast.success(
          {
            clock_in: "Clocked in",
            start_break: "Break started",
            end_break: "Back from break",
            clock_out: "Clocked out — nice work",
          }[action],
        );
        setNote("");
        router.refresh();
      }
    });

  const worked = entry ? workedMinutes(entry) : 0;

  if (clockStatus === "clocked_out")
    return (
      <div className="rounded-lg bg-success/10 p-4 text-center">
        <p className="text-sm font-medium text-success">Clocked out</p>
        <p className="mt-1 text-2xl font-bold tabular-nums">
          {minutesToHm(worked)}
        </p>
        <p className="text-xs text-muted-foreground">worked</p>
      </div>
    );

  if (clockStatus === "missed")
    return (
      <div className="rounded-lg bg-destructive/10 p-3 text-center text-sm text-destructive">
        Missed clock-out — an admin will sort this out.
      </div>
    );

  if (clockStatus === "not_started")
    return (
      <Button className="w-full" size="lg" disabled={pending} onClick={() => run("clock_in")}>
        <Clock className="mr-2 h-4 w-4" /> Clock in
      </Button>
    );

  // clocked_in or on_break
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-2">
        <span className="text-sm text-muted-foreground">
          {clockStatus === "on_break" ? "On break" : "Working"}
        </span>
        <span className="text-lg font-bold tabular-nums">{minutesToHm(worked)}</span>
      </div>

      {clockStatus === "on_break" ? (
        <Button className="w-full" size="lg" disabled={pending} onClick={() => run("end_break")}>
          <Play className="mr-2 h-4 w-4" /> End break
        </Button>
      ) : (
        <>
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add a note for clock-out (optional)"
            className="h-9"
          />
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              disabled={pending}
              onClick={() => run("start_break")}
            >
              <Coffee className="mr-2 h-4 w-4" /> Break
            </Button>
            <Button
              className="flex-1"
              disabled={pending}
              onClick={() => run("clock_out")}
            >
              <LogOut className="mr-2 h-4 w-4" /> Clock out
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

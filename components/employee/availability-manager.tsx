"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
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
import { cn } from "@/lib/utils";
import { formatAwstDate, formatAwstTime } from "@/lib/time/awst";
import {
  AVAILABILITY_KINDS,
  AVAILABILITY_LABELS,
  AVAILABILITY_STYLES,
  type AvailabilityKind,
} from "@/lib/constants/availability";
import { addAvailability, deleteAvailability } from "@/app/(employee)/app/actions";
import type { AvailabilityBlock } from "@/lib/queries/employee";

export function AvailabilityManager({ blocks }: { blocks: AvailabilityBlock[] }) {
  const [adding, setAdding] = useState(false);
  const [startLocal, setStartLocal] = useState("");
  const [endLocal, setEndLocal] = useState("");
  const [kind, setKind] = useState<AvailabilityKind>("unavailable");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  const submit = () =>
    start(async () => {
      if (!startLocal || !endLocal) {
        toast.error("Pick a start and end");
        return;
      }
      const res = await addAvailability({ startLocal, endLocal, kind, note });
      if (res.error) toast.error(res.error);
      else {
        toast.success("Availability added");
        setAdding(false);
        setStartLocal("");
        setEndLocal("");
        setNote("");
        router.refresh();
      }
    });

  const remove = (id: string) =>
    start(async () => {
      const res = await deleteAvailability(id);
      if (res.error) toast.error(res.error);
      else router.refresh();
    });

  return (
    <div className="space-y-3">
      {blocks.length === 0 && !adding && (
        <p className="text-sm text-muted-foreground">
          No availability set. Let the team know when you can&apos;t work.
        </p>
      )}

      {blocks.map((b) => {
        const k = b.kind as AvailabilityKind;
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
                {formatAwstDate(b.start_at)} {formatAwstTime(b.start_at)} –{" "}
                {formatAwstDate(b.end_at) === formatAwstDate(b.start_at)
                  ? formatAwstTime(b.end_at)
                  : `${formatAwstDate(b.end_at)} ${formatAwstTime(b.end_at)}`}
              </p>
              {b.note && <p className="text-xs text-muted-foreground">{b.note}</p>}
            </div>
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

      {adding ? (
        <div className="space-y-3 rounded-lg border p-3">
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={kind} onValueChange={(v) => setKind(v as AvailabilityKind)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AVAILABILITY_KINDS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {AVAILABILITY_LABELS[k]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="avs">From</Label>
              <Input
                id="avs"
                type="datetime-local"
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ave">To</Label>
              <Input
                id="ave"
                type="datetime-local"
                value={endLocal}
                onChange={(e) => setEndLocal(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="avn">Note (optional)</Label>
            <Input
              id="avn"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. available after 4pm"
            />
          </div>
          <div className="flex gap-2">
            <Button onClick={submit} disabled={pending} className="flex-1">
              Add
            </Button>
            <Button variant="outline" onClick={() => setAdding(false)} disabled={pending}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="outline" className="w-full" onClick={() => setAdding(true)}>
          <Plus className="mr-2 h-4 w-4" /> Add availability
        </Button>
      )}
    </div>
  );
}

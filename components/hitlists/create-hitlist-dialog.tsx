"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createHitlist } from "@/lib/actions/hitlists";
import { HITLIST_NAME_MAX } from "@/lib/constants/hitlists";
import type { StaffOption } from "./hitlist-settings-sheet";
import { hitlistHref } from "./names";

export type EventOption = { id: string; name: string; site_lead_id: string | null };

const inputCls =
  "flex min-h-16 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50";

export function CreateHitlistDialog({
  events,
  staff,
  presetEventId,
  surface,
  size = "default",
}: {
  events: EventOption[];
  staff: StaffOption[];
  presetEventId?: string;
  surface: "employee" | "admin";
  size?: "default" | "sm";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [eventId, setEventId] = useState(presetEventId ?? "none");
  const [supervisorId, setSupervisorId] = useState("auto");

  useEffect(() => {
    if (!open) return;
    setName("");
    setDescription("");
    setEventId(presetEventId ?? "none");
    setSupervisorId("auto");
  }, [open, presetEventId]);

  const event = events.find((e) => e.id === eventId) ?? null;
  const defaultSupervisor = event?.site_lead_id
    ? staff.find((s) => s.id === event.site_lead_id) ?? null
    : null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Give the list a name");
      return;
    }
    start(async () => {
      const res = await createHitlist({
        name: name.trim(),
        description: description.trim() || undefined,
        eventId: eventId === "none" ? null : eventId,
        supervisorId:
          supervisorId === "auto" ? undefined : supervisorId === "none" ? null : supervisorId,
      });
      if (res.error || !res.id) {
        toast.error(res.error ?? "Couldn't create the list");
        return;
      }
      setOpen(false);
      router.push(hitlistHref(surface, res.id));
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size={size}>
          <Plus className="mr-1.5 h-4 w-4" /> New list
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>New hitlist</DialogTitle>
            <DialogDescription>
              Everyone rostered on the event can add tasks, tick them off and attach photos.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-hl-name">Name</Label>
              <Input
                id="new-hl-name"
                value={name}
                maxLength={HITLIST_NAME_MAX}
                onChange={(e) => setName(e.target.value)}
                placeholder="Bump-out hitlist"
                autoFocus
                className="h-10"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-hl-event">Event</Label>
              <Select value={eventId} onValueChange={setEventId} disabled={!!presetEventId}>
                <SelectTrigger id="new-hl-event" className="h-10">
                  <SelectValue placeholder="No event" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No event — all crew</SelectItem>
                  {events.map((ev) => (
                    <SelectItem key={ev.id} value={ev.id}>
                      {ev.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-hl-supervisor">Supervisor</Label>
              <Select value={supervisorId} onValueChange={setSupervisorId}>
                <SelectTrigger id="new-hl-supervisor" className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">
                    {defaultSupervisor
                      ? `Event site lead (${defaultSupervisor.full_name ?? defaultSupervisor.email})`
                      : "Event site lead (none set)"}
                  </SelectItem>
                  <SelectItem value="none">None</SelectItem>
                  {staff.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.full_name ?? s.email ?? "Unnamed"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Notified each time a task is ticked off, along with the admins.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-hl-desc">Description</Label>
              <textarea
                id="new-hl-desc"
                value={description}
                maxLength={1000}
                onChange={(e) => setDescription(e.target.value)}
                className={inputCls}
                placeholder="Optional."
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create list
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

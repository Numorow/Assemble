import type { Database } from "@/lib/database.types";

export type EventStatus = Database["public"]["Enums"]["event_status"];

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  draft: "Draft",
  planning: "Planning",
  roster_in_progress: "Roster in progress",
  published: "Published",
  live: "Live",
  completed: "Completed",
  archived: "Archived",
};

export const EVENT_STATUSES: EventStatus[] = [
  "draft",
  "planning",
  "roster_in_progress",
  "published",
  "live",
  "completed",
  "archived",
];

export const EVENT_STATUS_STYLES: Record<EventStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  planning: "bg-info/10 text-info",
  roster_in_progress: "bg-warning/15 text-warning",
  published: "bg-info/10 text-info",
  live: "bg-success/10 text-success",
  completed: "bg-muted text-muted-foreground",
  archived: "bg-muted text-muted-foreground line-through",
};

/** Roles allowed to create/edit events (matches the events RLS policy). */
export const EVENT_MANAGER_ROLES = ["super_admin", "admin", "scheduler"] as const;

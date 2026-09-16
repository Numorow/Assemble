// Client-safe hitlist types and pure helpers (no server-only imports), so
// client components can use them without pulling next/headers into the
// browser bundle — same split as lib/queries/chat-shared.ts.

import type { HitlistStatus } from "@/lib/constants/hitlists";
import type { Json } from "@/lib/database.types";

export type HitlistSummary = {
  id: string;
  name: string;
  description: string | null;
  status: HitlistStatus;
  event_id: string | null;
  supervisor_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  event: {
    id: string;
    name: string;
    start_date: string | null;
    end_date: string | null;
    site_lead_id: string | null;
    project_manager_id: string | null;
  } | null;
  supervisor: { id: string; full_name: string | null; preferred_name: string | null } | null;
  open_count: number;
  total_count: number;
};

export type HitlistPhoto = {
  id: string;
  task_id: string;
  hitlist_id: string;
  storage_path: string;
  original_path: string | null;
  annotations: Json | null;
  caption: string | null;
  width: number | null;
  height: number | null;
  created_by: string | null;
  created_at: string;
  /** Signed URL for storage_path, valid for an hour. */
  url: string | null;
};

export type PersonName = { full_name: string | null; preferred_name: string | null };

export type HitlistTask = {
  id: string;
  hitlist_id: string;
  title: string;
  notes: string | null;
  is_priority: boolean;
  assigned_employee_id: string | null;
  position: number;
  completed_at: string | null;
  completed_by: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  assignee: { id: string; profile: (PersonName & { avatar_url: string | null }) | null } | null;
  completer: PersonName | null;
  creator: PersonName | null;
  photos: HitlistPhoto[];
};

export type HitlistDetail = HitlistSummary & { tasks: HitlistTask[] };

export type HitlistAssignee = {
  employee_id: string;
  profile_id: string;
  full_name: string | null;
  preferred_name: string | null;
  avatar_url: string | null;
};

/** App-side mirror of can_manage_hitlist() for UI gating; RLS is authoritative. */
export function userCanManageHitlist(
  user: { id: string; roles: readonly string[] },
  hitlist: Pick<HitlistSummary, "supervisor_id" | "created_by" | "event">,
  managerRoles: readonly string[],
): boolean {
  if (user.roles.some((r) => managerRoles.includes(r))) return true;
  if (hitlist.supervisor_id === user.id || hitlist.created_by === user.id) return true;
  return (
    !!hitlist.event &&
    (hitlist.event.site_lead_id === user.id || hitlist.event.project_manager_id === user.id)
  );
}

/** Open tasks first (priority, then position); done tasks newest first. */
export function sortTasks(tasks: HitlistTask[]): HitlistTask[] {
  return [...tasks].sort((a, b) => {
    const aDone = !!a.completed_at;
    const bDone = !!b.completed_at;
    if (aDone !== bDone) return aDone ? 1 : -1;
    if (aDone && bDone) return (b.completed_at ?? "").localeCompare(a.completed_at ?? "");
    if (a.is_priority !== b.is_priority) return a.is_priority ? -1 : 1;
    if (a.position !== b.position) return a.position - b.position;
    return a.created_at.localeCompare(b.created_at);
  });
}

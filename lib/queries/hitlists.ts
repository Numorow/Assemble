import { createClient } from "@/lib/supabase/server";
import { HITLIST_PHOTO_BUCKET, type HitlistStatus } from "@/lib/constants/hitlists";
import type { Json } from "@/lib/database.types";

// RLS (can_access_hitlist) does the scoping for every query here, so the same
// functions serve the crew app and the admin console.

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

type SummaryRow = Omit<HitlistSummary, "open_count" | "total_count"> & {
  tasks: { id: string; completed_at: string | null }[];
};

// hitlists has two FKs to profiles (supervisor_id, created_by) so the embed
// must name the constraint, as lib/queries/events.ts does for events.
const SUMMARY_SELECT =
  "id, name, description, status, event_id, supervisor_id, created_by, created_at, updated_at, closed_at, event:events(id, name, start_date, end_date, site_lead_id, project_manager_id), supervisor:profiles!hitlists_supervisor_id_fkey(id, full_name, preferred_name), tasks:hitlist_tasks(id, completed_at)";

function summarise(row: SummaryRow): HitlistSummary {
  const { tasks, ...rest } = row;
  return {
    ...rest,
    total_count: tasks.length,
    open_count: tasks.filter((t) => !t.completed_at).length,
  };
}

export async function listHitlists(opts: { status?: HitlistStatus } = {}): Promise<HitlistSummary[]> {
  const supabase = await createClient();
  let q = supabase.from("hitlists").select(SUMMARY_SELECT).order("updated_at", { ascending: false });
  if (opts.status) q = q.eq("status", opts.status);
  const { data } = await q;
  return ((data ?? []) as unknown as SummaryRow[]).map(summarise);
}

export async function listEventHitlists(eventId: string): Promise<HitlistSummary[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("hitlists")
    .select(SUMMARY_SELECT)
    .eq("event_id", eventId)
    .order("status")
    .order("updated_at", { ascending: false });
  return ((data ?? []) as unknown as SummaryRow[]).map(summarise);
}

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

// hitlist_tasks has two FKs to profiles (completed_by, created_by).
const TASK_SELECT =
  "id, hitlist_id, title, notes, is_priority, assigned_employee_id, position, completed_at, completed_by, created_by, created_at, updated_at, assignee:employees!hitlist_tasks_assigned_employee_id_fkey(id, profile:profiles(full_name, preferred_name, avatar_url)), completer:profiles!hitlist_tasks_completed_by_fkey(full_name, preferred_name), creator:profiles!hitlist_tasks_created_by_fkey(full_name, preferred_name), photos:hitlist_task_photos(id, task_id, hitlist_id, storage_path, original_path, annotations, caption, width, height, created_by, created_at)";

type TaskRow = Omit<HitlistTask, "photos"> & { photos: Omit<HitlistPhoto, "url">[] };

const SIGNED_URL_TTL = 60 * 60;

async function signPhotos(
  supabase: Awaited<ReturnType<typeof createClient>>,
  rows: TaskRow[],
): Promise<HitlistTask[]> {
  const paths = rows.flatMap((t) => t.photos.map((p) => p.storage_path));
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data } = await supabase.storage
      .from(HITLIST_PHOTO_BUCKET)
      .createSignedUrls(paths, SIGNED_URL_TTL);
    for (const item of data ?? []) {
      if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
    }
  }
  return rows.map((t) => ({
    ...t,
    photos: [...t.photos]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((p) => ({ ...p, url: urls.get(p.storage_path) ?? null })),
  }));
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

export async function listHitlistTasks(hitlistId: string): Promise<HitlistTask[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("hitlist_tasks")
    .select(TASK_SELECT)
    .eq("hitlist_id", hitlistId);
  const rows = (data ?? []) as unknown as TaskRow[];
  return sortTasks(await signPhotos(supabase, rows));
}

export async function getHitlistTask(id: string): Promise<HitlistTask | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("hitlist_tasks").select(TASK_SELECT).eq("id", id).maybeSingle();
  if (!data) return null;
  const [task] = await signPhotos(supabase, [data as unknown as TaskRow]);
  return task;
}

export async function getHitlist(id: string): Promise<HitlistDetail | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("hitlists")
    .select(SUMMARY_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const tasks = await listHitlistTasks(id);
  return { ...summarise(data as unknown as SummaryRow), tasks };
}

export type HitlistAssignee = {
  employee_id: string;
  profile_id: string;
  full_name: string | null;
  preferred_name: string | null;
  avatar_url: string | null;
};

/** Crew who can be assigned a task on this list (definer RPC: crew sessions
 *  cannot list other employees under RLS). */
export async function listHitlistAssignees(hitlistId: string): Promise<HitlistAssignee[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("list_hitlist_assignees", { p_hitlist_id: hitlistId });
  return (data ?? []) as HitlistAssignee[];
}

/** Events a list can be attached to (whatever the caller can see, minus archived). */
export async function listHitlistEventOptions(): Promise<
  { id: string; name: string; site_lead_id: string | null; start_date: string | null }[]
> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("events")
    .select("id, name, site_lead_id, start_date")
    .neq("status", "archived")
    .order("start_date", { ascending: false, nullsFirst: false });
  return (data ?? []) as { id: string; name: string; site_lead_id: string | null; start_date: string | null }[];
}

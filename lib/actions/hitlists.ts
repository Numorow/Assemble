"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser, type SessionUser } from "@/lib/auth";
import {
  HITLIST_CREATOR_ROLES,
  HITLIST_NAME_MAX,
  HITLIST_PHOTO_BUCKET,
  MAX_PHOTOS_PER_TASK,
  TASK_NOTES_MAX,
  TASK_TITLE_MAX,
} from "@/lib/constants/hitlists";
import {
  getHitlist,
  getHitlistTask,
  listHitlistTasks,
  type HitlistDetail,
  type HitlistTask,
} from "@/lib/queries/hitlists";
import { markupSchema } from "@/lib/markup/shapes";
import type { Database } from "@/lib/database.types";

type HitlistPatch = Database["public"]["Tables"]["hitlists"]["Update"];
type TaskPatch = Database["public"]["Tables"]["hitlist_tasks"]["Update"];
type PhotoPatch = Database["public"]["Tables"]["hitlist_task_photos"]["Update"];

// Shared by the crew app and the admin console (like lib/actions/chat.ts).
// Row scope is RLS: can_access_hitlist / can_write_hitlist / can_manage_hitlist.
// The role checks here are defense-in-depth for the few staff-only actions.

type Result<T = unknown> = { ok?: boolean; error?: string } & T;

function friendly(error: { code?: string; message: string }): string {
  // 42501 = insufficient_privilege (a row-level security denial).
  if (error.code === "42501") return "You don't have access to this list.";
  return error.message;
}

function revalidateHitlist(id?: string, eventId?: string | null) {
  revalidatePath("/app");
  revalidatePath("/app/hitlists");
  revalidatePath("/admin/hitlists");
  if (id) {
    revalidatePath(`/app/hitlists/${id}`);
    revalidatePath(`/admin/hitlists/${id}`);
  }
  if (eventId) revalidatePath(`/admin/events/${eventId}`);
}

function isCreator(user: SessionUser): boolean {
  return user.roles.some((r) => (HITLIST_CREATOR_ROLES as readonly string[]).includes(r));
}

// ============================== lists ==============================

const hitlistSchema = z.object({
  name: z.string().trim().min(1).max(HITLIST_NAME_MAX),
  description: z.string().trim().max(1000).optional(),
  eventId: z.string().uuid().nullable().optional(),
  supervisorId: z.string().uuid().nullable().optional(),
});

export type HitlistInput = z.infer<typeof hitlistSchema>;

export async function createHitlist(input: HitlistInput): Promise<Result<{ id?: string }>> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  if (!isCreator(user)) return { error: "Not authorised" };
  const parsed = hitlistSchema.safeParse(input);
  if (!parsed.success) return { error: "Give the list a name" };
  const v = parsed.data;

  const supabase = await createClient();
  let supervisorId = v.supervisorId ?? null;
  if (v.eventId && !supervisorId) {
    // Default the supervisor to the event's site lead.
    const { data: ev } = await supabase
      .from("events")
      .select("site_lead_id")
      .eq("id", v.eventId)
      .maybeSingle();
    supervisorId = ev?.site_lead_id ?? null;
  }

  const { data, error } = await supabase
    .from("hitlists")
    .insert({
      name: v.name,
      description: v.description?.trim() || null,
      event_id: v.eventId ?? null,
      supervisor_id: supervisorId,
      created_by: user.id,
    })
    .select("id")
    .single();
  if (error) return { error: friendly(error) };
  revalidateHitlist(data.id, v.eventId);
  return { ok: true, id: data.id };
}

const hitlistUpdateSchema = z.object({
  name: z.string().trim().min(1).max(HITLIST_NAME_MAX).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  supervisorId: z.string().uuid().nullable().optional(),
  status: z.enum(["open", "closed"]).optional(),
});

export async function updateHitlist(
  id: string,
  input: z.infer<typeof hitlistUpdateSchema>,
): Promise<Result> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  const parsed = hitlistUpdateSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid list details" };
  const v = parsed.data;

  const patch: HitlistPatch = {};
  if (v.name !== undefined) patch.name = v.name;
  if (v.description !== undefined) patch.description = v.description?.trim() || null;
  if (v.supervisorId !== undefined) patch.supervisor_id = v.supervisorId;
  if (v.status !== undefined) {
    patch.status = v.status;
    patch.closed_at = v.status === "closed" ? new Date().toISOString() : null;
  }
  if (Object.keys(patch).length === 0) return { ok: true };

  const supabase = await createClient();
  // RLS USING silently matches no rows when the caller can't manage the list.
  const { data, error } = await supabase
    .from("hitlists")
    .update(patch)
    .eq("id", id)
    .select("id, event_id")
    .maybeSingle();
  if (error) return { error: friendly(error) };
  if (!data) return { error: "You can't change this list." };
  revalidateHitlist(id, data.event_id);
  return { ok: true };
}

export async function deleteHitlist(id: string): Promise<Result> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  const isAdmin = user.roles.some((r) => r === "super_admin" || r === "admin");
  if (!isAdmin) return { error: "Only an admin can delete a list." };

  const supabase = await createClient();
  const { data: list } = await supabase
    .from("hitlists")
    .select("id, event_id")
    .eq("id", id)
    .maybeSingle();
  if (!list) return { error: "List not found" };

  // Clear storage first; the row cascade removes tasks and photo rows.
  const { data: photos } = await supabase
    .from("hitlist_task_photos")
    .select("storage_path, original_path")
    .eq("hitlist_id", id);
  const paths = (photos ?? []).flatMap((p) =>
    [p.storage_path, p.original_path].filter((x): x is string => !!x),
  );
  if (paths.length) await supabase.storage.from(HITLIST_PHOTO_BUCKET).remove(paths);

  const { error } = await supabase.from("hitlists").delete().eq("id", id);
  if (error) return { error: friendly(error) };
  revalidateHitlist(id, list.event_id);
  return { ok: true };
}

/** Fresh copy of the list (used by the board to resync after a live update). */
export async function refreshHitlist(id: string): Promise<Result<{ hitlist?: HitlistDetail }>> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  const hitlist = await getHitlist(id);
  if (!hitlist) return { error: "List not found" };
  return { ok: true, hitlist };
}

// ============================== tasks ==============================

const taskSchema = z.object({
  title: z.string().trim().min(1).max(TASK_TITLE_MAX),
  notes: z.string().trim().max(TASK_NOTES_MAX).nullable().optional(),
  isPriority: z.boolean().optional(),
  assignedEmployeeId: z.string().uuid().nullable().optional(),
});

export type TaskInput = z.infer<typeof taskSchema>;

export async function addTask(
  hitlistId: string,
  input: TaskInput,
): Promise<Result<{ task?: HitlistTask }>> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) return { error: "Type what needs doing" };
  const v = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("hitlist_tasks")
    .insert({
      hitlist_id: hitlistId,
      title: v.title,
      notes: v.notes?.trim() || null,
      is_priority: v.isPriority ?? false,
      assigned_employee_id: v.assignedEmployeeId ?? null,
    })
    .select("id")
    .single();
  if (error) return { error: friendly(error) };
  const task = await getHitlistTask(data.id);
  revalidateHitlist(hitlistId);
  return { ok: true, task: task ?? undefined };
}

const taskPatchSchema = taskSchema.partial();

export async function updateTask(
  taskId: string,
  input: z.infer<typeof taskPatchSchema>,
): Promise<Result<{ task?: HitlistTask }>> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  const parsed = taskPatchSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid task details" };
  const v = parsed.data;

  const patch: TaskPatch = {};
  if (v.title !== undefined) patch.title = v.title;
  if (v.notes !== undefined) patch.notes = v.notes?.trim() || null;
  if (v.isPriority !== undefined) patch.is_priority = v.isPriority;
  if (v.assignedEmployeeId !== undefined) patch.assigned_employee_id = v.assignedEmployeeId;
  if (Object.keys(patch).length === 0) return { ok: true };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("hitlist_tasks")
    .update(patch)
    .eq("id", taskId)
    .select("id, hitlist_id")
    .maybeSingle();
  if (error) return { error: friendly(error) };
  if (!data) return { error: "This list is closed or you don't have access." };
  const task = await getHitlistTask(taskId);
  revalidateHitlist(data.hitlist_id);
  return { ok: true, task: task ?? undefined };
}

/** Tick or untick. The DB trigger stamps completed_by and sends the
 *  completion notifications; the client only flips completed_at. */
export async function setTaskDone(
  taskId: string,
  done: boolean,
): Promise<Result<{ task?: HitlistTask }>> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("hitlist_tasks")
    .update({ completed_at: done ? new Date().toISOString() : null })
    .eq("id", taskId)
    .select("id, hitlist_id")
    .maybeSingle();
  if (error) return { error: friendly(error) };
  if (!data) return { error: "This list is closed or you don't have access." };
  const task = await getHitlistTask(taskId);
  revalidateHitlist(data.hitlist_id);
  return { ok: true, task: task ?? undefined };
}

export async function deleteTask(taskId: string): Promise<Result> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };

  const supabase = await createClient();
  const { data: photos } = await supabase
    .from("hitlist_task_photos")
    .select("storage_path, original_path")
    .eq("task_id", taskId);
  const { data, error } = await supabase
    .from("hitlist_tasks")
    .delete()
    .eq("id", taskId)
    .select("id, hitlist_id")
    .maybeSingle();
  if (error) return { error: friendly(error) };
  if (!data) return { error: "Only the person who added a task, or a supervisor, can delete it." };

  const paths = (photos ?? []).flatMap((p) =>
    [p.storage_path, p.original_path].filter((x): x is string => !!x),
  );
  if (paths.length) await supabase.storage.from(HITLIST_PHOTO_BUCKET).remove(paths);
  revalidateHitlist(data.hitlist_id);
  return { ok: true };
}

export async function reorderTasks(hitlistId: string, orderedIds: string[]): Promise<Result> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  const ids = z.array(z.string().uuid()).max(500).safeParse(orderedIds);
  if (!ids.success) return { error: "Invalid order" };

  const supabase = await createClient();
  // One update per task keeps RLS per-row; lists are small.
  for (let i = 0; i < ids.data.length; i++) {
    const { error } = await supabase
      .from("hitlist_tasks")
      .update({ position: i + 1 })
      .eq("id", ids.data[i])
      .eq("hitlist_id", hitlistId);
    if (error) return { error: friendly(error) };
  }
  revalidateHitlist(hitlistId);
  return { ok: true };
}

/** Tasks only (cheaper than refreshHitlist when the header hasn't changed). */
export async function refreshTasks(hitlistId: string): Promise<Result<{ tasks?: HitlistTask[] }>> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  return { ok: true, tasks: await listHitlistTasks(hitlistId) };
}

// ============================== photos ==============================

const OBJECT_NAME = /^[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/;

function pathBelongsToTask(path: string, hitlistId: string, taskId: string): boolean {
  const prefix = `${hitlistId}/${taskId}/`;
  return path.startsWith(prefix) && OBJECT_NAME.test(path.slice(prefix.length));
}

const photoSchema = z.object({
  storagePath: z.string().min(1).max(300),
  originalPath: z.string().min(1).max(300).nullable().optional(),
  annotations: markupSchema.nullable().optional(),
  caption: z.string().trim().max(200).nullable().optional(),
  width: z.number().int().positive().max(20000),
  height: z.number().int().positive().max(20000),
});

export type PhotoInput = z.infer<typeof photoSchema>;

/** The objects are already uploaded client-side to hitlist-photos under
 *  {hitlist_id}/{task_id}/ (the storage policy checks can_write_hitlist);
 *  this records them. The DB trigger re-checks the path prefix. */
export async function addTaskPhoto(
  taskId: string,
  input: PhotoInput,
): Promise<Result<{ task?: HitlistTask }>> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  const parsed = photoSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid photo details" };
  const v = parsed.data;

  const supabase = await createClient();
  const { data: task } = await supabase
    .from("hitlist_tasks")
    .select("id, hitlist_id, photos:hitlist_task_photos(id)")
    .eq("id", taskId)
    .maybeSingle();
  if (!task) return { error: "Task not found" };
  const existing = (task.photos as { id: string }[] | null) ?? [];
  if (existing.length >= MAX_PHOTOS_PER_TASK)
    return { error: `A task can have up to ${MAX_PHOTOS_PER_TASK} photos.` };
  if (
    !pathBelongsToTask(v.storagePath, task.hitlist_id, taskId) ||
    (v.originalPath && !pathBelongsToTask(v.originalPath, task.hitlist_id, taskId))
  )
    return { error: "Photo path does not belong to this task" };

  const { error } = await supabase.from("hitlist_task_photos").insert({
    task_id: taskId,
    hitlist_id: task.hitlist_id,
    storage_path: v.storagePath,
    original_path: v.originalPath ?? null,
    annotations: v.annotations ?? null,
    caption: v.caption?.trim() || null,
    width: v.width,
    height: v.height,
  });
  if (error) return { error: friendly(error) };
  const fresh = await getHitlistTask(taskId);
  revalidateHitlist(task.hitlist_id);
  return { ok: true, task: fresh ?? undefined };
}

const photoPatchSchema = z.object({
  storagePath: z.string().min(1).max(300).optional(),
  annotations: markupSchema.nullable().optional(),
  caption: z.string().trim().max(200).nullable().optional(),
});

/** After re-editing markup: point the photo at the newly flattened object and
 *  drop the previous one (the original is kept). */
export async function updateTaskPhoto(
  photoId: string,
  input: z.infer<typeof photoPatchSchema>,
): Promise<Result<{ task?: HitlistTask }>> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  const parsed = photoPatchSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid photo details" };
  const v = parsed.data;

  const supabase = await createClient();
  const { data: photo } = await supabase
    .from("hitlist_task_photos")
    .select("id, task_id, hitlist_id, storage_path, original_path")
    .eq("id", photoId)
    .maybeSingle();
  if (!photo) return { error: "Photo not found" };

  const patch: PhotoPatch = {};
  if (v.storagePath !== undefined) {
    if (!pathBelongsToTask(v.storagePath, photo.hitlist_id, photo.task_id))
      return { error: "Photo path does not belong to this task" };
    patch.storage_path = v.storagePath;
  }
  if (v.annotations !== undefined) patch.annotations = v.annotations;
  if (v.caption !== undefined) patch.caption = v.caption?.trim() || null;
  if (Object.keys(patch).length === 0) return { ok: true };

  const { data, error } = await supabase
    .from("hitlist_task_photos")
    .update(patch)
    .eq("id", photoId)
    .select("id")
    .maybeSingle();
  if (error) return { error: friendly(error) };
  if (!data) return { error: "Only the person who added a photo, or a supervisor, can change it." };

  if (
    v.storagePath &&
    v.storagePath !== photo.storage_path &&
    photo.storage_path !== photo.original_path
  ) {
    await supabase.storage.from(HITLIST_PHOTO_BUCKET).remove([photo.storage_path]);
  }
  const task = await getHitlistTask(photo.task_id);
  revalidateHitlist(photo.hitlist_id);
  return { ok: true, task: task ?? undefined };
}

export async function deleteTaskPhoto(photoId: string): Promise<Result<{ task?: HitlistTask }>> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("hitlist_task_photos")
    .delete()
    .eq("id", photoId)
    .select("id, task_id, hitlist_id, storage_path, original_path")
    .maybeSingle();
  if (error) return { error: friendly(error) };
  if (!data) return { error: "Only the person who added a photo, or a supervisor, can delete it." };

  const paths = [data.storage_path, data.original_path].filter((x): x is string => !!x);
  await supabase.storage.from(HITLIST_PHOTO_BUCKET).remove(paths);
  const task = await getHitlistTask(data.task_id);
  revalidateHitlist(data.hitlist_id);
  return { ok: true, task: task ?? undefined };
}

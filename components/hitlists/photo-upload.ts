"use client";

import { createClient } from "@/lib/supabase/client";
import { HITLIST_PHOTO_BUCKET } from "@/lib/constants/hitlists";
import type { HitlistTask } from "@/lib/queries/hitlists-shared";

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function photoPath(task: Pick<HitlistTask, "id" | "hitlist_id">, suffix = ""): string {
  return `${task.hitlist_id}/${task.id}/${newId()}${suffix}.jpg`;
}

/** Client-side upload straight to the private bucket; the storage policy
 *  checks can_write_hitlist on the folder. Throws with a plain message. */
export async function uploadPhoto(path: string, blob: Blob): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.storage
    .from(HITLIST_PHOTO_BUCKET)
    .upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw new Error(error.message || "Couldn't upload the photo");
}

export async function removePhotos(paths: string[]): Promise<void> {
  if (!paths.length) return;
  const supabase = createClient();
  await supabase.storage.from(HITLIST_PHOTO_BUCKET).remove(paths);
}

/** Download an object as a Blob (RLS-authorised, no CORS concerns). */
export async function downloadPhoto(path: string): Promise<Blob> {
  const supabase = createClient();
  const { data, error } = await supabase.storage.from(HITLIST_PHOTO_BUCKET).download(path);
  if (error || !data) throw new Error(error?.message || "Couldn't load the photo");
  return data;
}

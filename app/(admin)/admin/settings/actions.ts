"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";

type ActionResult<T = unknown> = { ok?: boolean; error?: string } & T;

// Managing the org's shift-role taxonomy is admin-only (stricter than the
// broad admin-console gate, which also lets schedulers/managers in).
async function requireRoleManager() {
  const u = await getSessionUser();
  if (!u) return null;
  return u.roles.some((r) => r === "super_admin" || r === "admin") ? u : null;
}

export async function createRole(input: {
  name: string;
  description?: string;
}): Promise<ActionResult> {
  if (!(await requireRoleManager())) return { error: "Not authorised" };
  const name = input.name.trim();
  if (!name) return { error: "Name is required" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("classifications")
    .insert({ name, description: input.description?.trim() || null, active: true });
  if (error) return { error: error.message };
  revalidatePath("/admin/settings");
  return { ok: true };
}

export async function updateRole(
  id: string,
  input: { name?: string; description?: string | null },
): Promise<ActionResult> {
  if (!(await requireRoleManager())) return { error: "Not authorised" };
  const patch: { name?: string; description?: string | null } = {};
  if (input.name !== undefined) {
    const n = input.name.trim();
    if (!n) return { error: "Name is required" };
    patch.name = n;
  }
  if (input.description !== undefined)
    patch.description = input.description?.trim() || null;
  if (!Object.keys(patch).length) return { ok: true };
  const supabase = await createClient();
  const { error } = await supabase
    .from("classifications")
    .update(patch)
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/settings");
  return { ok: true };
}

export async function setRoleActive(
  id: string,
  active: boolean,
): Promise<ActionResult> {
  if (!(await requireRoleManager())) return { error: "Not authorised" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("classifications")
    .update({ active })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/settings");
  return { ok: true };
}

export async function deleteRole(id: string): Promise<ActionResult> {
  if (!(await requireRoleManager())) return { error: "Not authorised" };
  const supabase = await createClient();
  // Don't orphan shifts/employees that reference this role — make the admin
  // deactivate an in-use role instead (keeps history intact).
  const [{ count: shiftCount }, { count: empCount }] = await Promise.all([
    supabase
      .from("shifts")
      .select("id", { count: "exact", head: true })
      .eq("classification_id", id),
    supabase
      .from("employees")
      .select("id", { count: "exact", head: true })
      .eq("classification_id", id),
  ]);
  const inUse = (shiftCount ?? 0) + (empCount ?? 0);
  if (inUse > 0)
    return {
      error: `Role is used by ${inUse} record(s) — deactivate it instead of deleting.`,
    };
  const { error } = await supabase
    .from("classifications")
    .delete()
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/settings");
  return { ok: true };
}

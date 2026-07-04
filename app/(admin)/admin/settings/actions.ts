"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { isRoleColor } from "@/lib/constants/role-colors";

type ActionResult<T = unknown> = { ok?: boolean; error?: string } & T;

// A colour is either null (cleared) or one of our palette hexes.
const roleColor = z
  .string()
  .nullable()
  .optional()
  .refine((v) => v == null || isRoleColor(v), "Invalid colour");

// Managing the org's shift-role taxonomy is admin-only (stricter than the
// broad admin-console gate, which also lets schedulers/managers in).
async function requireRoleManager() {
  const u = await getSessionUser();
  if (!u) return null;
  return u.roles.some((r) => r === "super_admin" || r === "admin") ? u : null;
}

const createRoleSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).optional(),
  color: roleColor,
});

export async function createRole(input: {
  name: string;
  description?: string;
  color?: string | null;
}): Promise<ActionResult> {
  if (!(await requireRoleManager())) return { error: "Not authorised" };
  const parsed = createRoleSchema.safeParse(input);
  if (!parsed.success) return { error: "Name is required" };
  const supabase = await createClient();
  const { error } = await supabase.from("classifications").insert({
    name: parsed.data.name,
    description: parsed.data.description || null,
    color: parsed.data.color ?? null,
    active: true,
  });
  if (error) return { error: error.message };
  revalidatePath("/admin/settings");
  revalidatePath("/admin/schedule");
  return { ok: true };
}

const updateRoleSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  color: roleColor,
});

export async function updateRole(
  id: string,
  input: { name?: string; description?: string | null; color?: string | null },
): Promise<ActionResult> {
  if (!(await requireRoleManager())) return { error: "Not authorised" };
  if (!z.string().uuid().safeParse(id).success) return { error: "Invalid role" };
  const parsed = updateRoleSchema.safeParse(input);
  if (!parsed.success) return { error: "Name is required" };

  const patch: { name?: string; description?: string | null; color?: string | null } = {};
  if (parsed.data.name !== undefined) patch.name = parsed.data.name;
  if (parsed.data.description !== undefined)
    patch.description = parsed.data.description || null;
  if (parsed.data.color !== undefined) patch.color = parsed.data.color ?? null;
  if (!Object.keys(patch).length) return { ok: true };

  const supabase = await createClient();
  const { error } = await supabase
    .from("classifications")
    .update(patch)
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/settings");
  revalidatePath("/admin/schedule");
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

const RATE_FIELDS = [
  "pay_rate_ordinary",
  "pay_rate_saturday",
  "pay_rate_sunday",
  "pay_rate_public_holiday",
  "charge_rate_ordinary",
  "charge_rate_saturday",
  "charge_rate_sunday",
  "charge_rate_public_holiday",
] as const;

const rateValue = z.number().min(0).nullable().optional();
const updateRoleRatesSchema = z.object(
  Object.fromEntries(RATE_FIELDS.map((f) => [f, rateValue])) as Record<
    (typeof RATE_FIELDS)[number],
    typeof rateValue
  >,
);

export async function updateRoleRates(
  id: string,
  input: Partial<Record<(typeof RATE_FIELDS)[number], number | null>>,
): Promise<ActionResult> {
  if (!(await requireRoleManager())) return { error: "Not authorised" };
  if (!z.string().uuid().safeParse(id).success) return { error: "Invalid role" };
  const parsed = updateRoleRatesSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid rate value" };
  if (!Object.keys(parsed.data).length) return { ok: true };

  const supabase = await createClient();
  const { error } = await supabase.from("classifications").update(parsed.data).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/settings");
  revalidatePath("/admin/schedule");
  revalidatePath("/admin/insights");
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

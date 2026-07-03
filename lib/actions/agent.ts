"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { AGENT_SETTING_KEYS } from "@/lib/agent/settings";
import { deleteConversationById } from "@/lib/agent/conversations";

type Result = { ok?: boolean; error?: string };

async function requireAdmin() {
  const user = await getSessionUser();
  if (!user || !user.roles.some((r) => r === "super_admin" || r === "admin")) {
    return null;
  }
  return user;
}

/** Flip one of the three Kyro toggles. Key is whitelisted — never arbitrary. */
export async function updateAgentSetting(
  key: string,
  enabled: boolean,
): Promise<Result> {
  const user = await requireAdmin();
  if (!user) return { error: "Not authorised" };
  if (!(AGENT_SETTING_KEYS as readonly string[]).includes(key)) {
    return { error: "Unknown setting" };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("app_settings")
    .upsert({ key, value: enabled ? "true" : "false" }, { onConflict: "key" });
  if (error) return { error: error.message };
  revalidatePath("/admin/settings");
  revalidatePath("/admin", "layout"); // widget mount reads these
  return { ok: true };
}

/** Add/remove Kyro to a chat room (SECURITY DEFINER RPC enforces admin). */
export async function toggleAgentInRoom(
  roomId: string,
  enabled: boolean,
): Promise<Result> {
  const user = await requireAdmin();
  if (!user) return { error: "Not authorised" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_agent_chat_membership", {
    p_room_id: roomId,
    p_enabled: enabled,
  });
  if (error) return { error: error.message };
  revalidatePath(`/admin/chat/${roomId}`);
  return { ok: true };
}

export async function deleteConversation(id: string): Promise<Result> {
  const user = await requireAdmin();
  if (!user) return { error: "Not authorised" };
  const ok = await deleteConversationById(id); // RLS: owner only
  if (!ok) return { error: "Couldn't delete conversation" };
  revalidatePath("/admin/agent");
  return { ok: true };
}

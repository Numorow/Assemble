"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { AGENT_SETTING_KEYS } from "@/lib/agent/settings";
import { deleteConversationById } from "@/lib/agent/conversations";
import { APPROVAL_GATED, APPROVAL_TTL_MS } from "@/lib/agent/approvals";
import { executeTool } from "@/lib/agent/tools/exec";

type Result = { ok?: boolean; error?: string };

export type DecideApprovalResult = {
  ok?: boolean;
  error?: string;
  status?: "executed" | "failed" | "cancelled";
  /** Short human summary for the card. */
  summary?: string;
  /** Model-facing outcome content, for the resumption message. */
  content?: string;
};

/**
 * The admin pressed Confirm/Cancel on a Kyro approval card. On Confirm the
 * server executes the STORED input (never anything the model re-sent), so
 * what was shown on the card is exactly what runs.
 */
export async function decideApproval(
  approvalId: string,
  approve: boolean,
): Promise<DecideApprovalResult> {
  const user = await requireAdmin();
  if (!user) return { error: "Not authorised" };

  const supabase = await createClient();
  // RLS scopes to the owner; status filter makes double-clicks a no-op.
  const { data: row } = await supabase
    .from("agent_approvals")
    .select("id, tool_name, input, status, created_at")
    .eq("id", approvalId)
    .eq("status", "pending")
    .maybeSingle();
  if (!row) return { error: "This approval is gone or already decided" };
  if (!APPROVAL_GATED.has(row.tool_name)) {
    return { error: "Unknown approval action" };
  }

  const decidedAt = new Date().toISOString();

  if (Date.now() - new Date(row.created_at).getTime() > APPROVAL_TTL_MS) {
    await supabase
      .from("agent_approvals")
      .update({ status: "cancelled", decided_at: decidedAt })
      .eq("id", approvalId);
    return { error: "This approval expired — ask Kyro to propose it again" };
  }

  if (!approve) {
    await supabase
      .from("agent_approvals")
      .update({ status: "cancelled", decided_at: decidedAt })
      .eq("id", approvalId);
    return { ok: true, status: "cancelled", summary: "Cancelled" };
  }

  const outcome = await executeTool(
    row.tool_name,
    row.input,
    { user, scope: { kind: "panel" }, approvedExecution: true },
    approvalId,
  );
  const status = outcome.isError ? "failed" : "executed";
  await supabase
    .from("agent_approvals")
    .update({
      status,
      decided_at: decidedAt,
      result: {
        ok: !outcome.isError,
        summary: outcome.summary,
        content: outcome.content,
      },
    })
    .eq("id", approvalId);

  return {
    ok: !outcome.isError,
    status,
    summary: outcome.summary,
    content: outcome.content,
  };
}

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

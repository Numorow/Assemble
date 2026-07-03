import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/database.types";

/**
 * Tools that mutate something consequential. The model calling one of these
 * only ever creates a PENDING approval row — the panel shows a Confirm/Cancel
 * card and the server executes the STORED input on Confirm (decideApproval).
 * The model can neither execute these directly nor claim the admin said yes.
 */
export const APPROVAL_GATED = new Set([
  "create_event",
  "create_shifts",
  "publish_shifts",
  "email_admins",
]);

/** How long a pending card stays actionable. */
export const APPROVAL_TTL_MS = 24 * 60 * 60 * 1000;

export type ApprovalStatus = "pending" | "executed" | "failed" | "cancelled";

export type ApprovalRecord = {
  id: string;
  tool_use_id: string;
  tool_name: string;
  input: Json;
  status: ApprovalStatus;
  result: { ok: boolean; summary: string; content: string } | null;
  created_at: string;
};

export async function createPendingApproval(opts: {
  conversationId: string;
  userId: string;
  toolUseId: string;
  toolName: string;
  input: unknown;
}): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("agent_approvals")
    .insert({
      conversation_id: opts.conversationId,
      user_id: opts.userId,
      tool_use_id: opts.toolUseId,
      tool_name: opts.toolName,
      input: opts.input as Json,
    })
    .select("id")
    .single();
  if (error) {
    console.error("createPendingApproval failed:", error.message);
    return null;
  }
  return data.id;
}

/** For replaying a stored conversation: approvals keyed by tool_use_id. */
export async function listApprovalsByToolUse(
  conversationId: string,
): Promise<Map<string, ApprovalRecord>> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("agent_approvals")
    .select("id, tool_use_id, tool_name, input, status, result, created_at")
    .eq("conversation_id", conversationId);
  return new Map(
    ((data ?? []) as unknown as ApprovalRecord[]).map((r) => [r.tool_use_id, r]),
  );
}

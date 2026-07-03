import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/database.types";

export type ConversationListItem = {
  id: string;
  title: string | null;
  created_at: string;
  updated_at: string;
};

/** Owner-admin scoped by RLS: callers only ever see their own conversations. */
export async function listConversations(): Promise<ConversationListItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("agent_conversations")
    .select("id, title, created_at, updated_at")
    .order("updated_at", { ascending: false })
    .limit(50);
  return (data ?? []) as ConversationListItem[];
}

export async function createConversation(
  userId: string,
  firstUserText: string,
): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("agent_conversations")
    .insert({ user_id: userId, title: autoTitle(firstUserText) })
    .select("id")
    .single();
  if (error) {
    console.error("createConversation failed:", error.message);
    return null;
  }
  return data.id;
}

/** Confirms the conversation exists and belongs to the caller (via RLS). */
export async function getConversation(
  id: string,
): Promise<ConversationListItem | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("agent_conversations")
    .select("id, title, created_at, updated_at")
    .eq("id", id)
    .maybeSingle();
  return (data as ConversationListItem | null) ?? null;
}

export async function deleteConversationById(id: string): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("agent_conversations")
    .delete()
    .eq("id", id);
  return !error;
}

/**
 * Rebuilds the Anthropic messages array for a conversation. Content is the
 * verbatim block array from previous turns (thinking/tool_use/tool_result
 * included) so the API accepts it as an exact replay.
 */
export async function loadConversationMessages(
  conversationId: string,
): Promise<Anthropic.MessageParam[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("agent_messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  return (data ?? []).map((row) => ({
    role: row.role as "user" | "assistant",
    content: row.content as unknown as Anthropic.MessageParam["content"],
  }));
}

/** Persists a completed turn (user message + everything the loop produced). */
export async function appendMessages(
  conversationId: string,
  messages: Anthropic.MessageParam[],
): Promise<void> {
  if (!messages.length) return;
  const supabase = await createClient();
  // Sequential timestamps keep ORDER BY created_at stable for same-ms inserts.
  const base = Date.now();
  const rows = messages.map((m, i) => ({
    conversation_id: conversationId,
    role: m.role,
    content: m.content as unknown as Json,
    created_at: new Date(base + i).toISOString(),
  }));
  const { error } = await supabase.from("agent_messages").insert(rows);
  if (error) console.error("appendMessages failed:", error.message);
  await supabase
    .from("agent_conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId);
}

export function autoTitle(text: string): string {
  const firstLine = text.trim().split("\n")[0] ?? "";
  const clean = firstLine.replace(/\s+/g, " ").trim();
  if (!clean) return "New conversation";
  return clean.length > 60 ? `${clean.slice(0, 57)}…` : clean;
}

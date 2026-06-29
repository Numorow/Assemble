"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";

type Result = { ok?: boolean; error?: string };

function friendlyError(error: { code?: string; message: string }): string {
  // 42501 = insufficient_privilege (a row-level security denial).
  if (error.code === "42501")
    return "You no longer have access to this conversation.";
  return error.message;
}

export async function sendMessage(
  roomId: string,
  body: string,
): Promise<Result> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  const text = body.trim();
  if (!text) return { error: "Message is empty" };
  if (text.length > 4000) return { error: "Message too long" };

  const supabase = await createClient();
  // RLS enforces is_room_member(room_id) AND sender_id = auth.uid().
  const { error } = await supabase
    .from("chat_messages")
    .insert({ room_id: roomId, sender_id: user.id, body: text });
  if (error) return { error: friendlyError(error) };
  return { ok: true };
}

export async function markRoomRead(roomId: string): Promise<Result> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("chat_members")
    .update({ last_read_at: new Date().toISOString() })
    .eq("room_id", roomId)
    .eq("user_id", user.id);
  if (error) return { error: error.message };

  // Refresh the room-list surfaces so the unread dot clears on navigation.
  revalidatePath("/app/chat");
  revalidatePath("/admin/chat");
  return { ok: true };
}

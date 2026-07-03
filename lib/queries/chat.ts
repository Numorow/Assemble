import { createClient } from "@/lib/supabase/server";
import type { ChatRoomType } from "@/lib/constants/chat";
import { MESSAGE_SELECT, type ChatMessage } from "./chat-shared";

export type { ChatMessage };

export type RoomListItem = {
  id: string;
  name: string;
  type: ChatRoomType;
  event_id: string | null;
  is_archived: boolean;
  last_read_at: string | null;
  is_muted: boolean;
  lastMessage: { body: string | null; created_at: string; sender_id: string | null } | null;
  hasUnread: boolean;
};

export async function listMyRooms(userId: string): Promise<RoomListItem[]> {
  const supabase = await createClient();
  const { data: members } = await supabase
    .from("chat_members")
    .select(
      "room_id, last_read_at, is_muted, room:chat_rooms(id, name, type, event_id, is_archived)",
    )
    .eq("user_id", userId)
    .is("left_at", null);

  type Row = {
    last_read_at: string | null;
    is_muted: boolean;
    room: {
      id: string;
      name: string;
      type: ChatRoomType;
      event_id: string | null;
      is_archived: boolean;
    } | null;
  };

  const rooms = (members ?? [])
    .map((m) => {
      const r = (m as unknown as Row).room;
      return r
        ? { ...r, last_read_at: (m as unknown as Row).last_read_at, is_muted: (m as unknown as Row).is_muted }
        : null;
    })
    .filter((r): r is NonNullable<typeof r> => !!r);

  const roomIds = rooms.map((r) => r.id);
  const lastByRoom = new Map<
    string,
    { body: string | null; created_at: string; sender_id: string | null }
  >();

  // Latest non-deleted message PER room (per-room limit, so a chatty room can
  // never starve a quiet one out of its last-message / unread state).
  const lasts = await Promise.all(
    roomIds.map((id) =>
      supabase
        .from("chat_messages")
        .select("room_id, body, created_at, sender_id")
        .eq("room_id", id)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ),
  );
  for (const { data } of lasts) {
    if (data) lastByRoom.set(data.room_id, data);
  }

  return rooms
    .map((r) => {
      const last = lastByRoom.get(r.id) ?? null;
      const hasUnread =
        !!last &&
        last.sender_id !== userId &&
        (!r.last_read_at || new Date(last.created_at) > new Date(r.last_read_at));
      return {
        id: r.id,
        name: r.name,
        type: r.type,
        event_id: r.event_id,
        is_archived: r.is_archived,
        last_read_at: r.last_read_at,
        is_muted: r.is_muted,
        lastMessage: last,
        hasUnread,
      };
    })
    .sort((a, b) => {
      // Company room pinned first, then by most recent message.
      if (a.type === "company" && b.type !== "company") return -1;
      if (b.type === "company" && a.type !== "company") return 1;
      const at = a.lastMessage?.created_at ?? "";
      const bt = b.lastMessage?.created_at ?? "";
      return bt.localeCompare(at);
    });
}

export type ChatRoomInfo = {
  id: string;
  name: string;
  type: ChatRoomType;
  event_id: string | null;
  is_archived: boolean;
};

export async function getRoom(roomId: string): Promise<ChatRoomInfo | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("chat_rooms")
    .select("id, name, type, event_id, is_archived")
    .eq("id", roomId)
    .maybeSingle();
  return (data as ChatRoomInfo | null) ?? null;
}

/** Whether Kyro (the agent bot) is an active member of this room. */
export async function agentIsRoomMember(roomId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("agent_is_room_member", {
    p_room_id: roomId,
  });
  return data === true;
}

/** Kyro's profile id — for rendering the AI badge on its messages. */
export async function getAgentProfileId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("agent_profile_id");
  return (data as string | null) ?? null;
}

export async function listMessages(
  roomId: string,
  limit = 80,
): Promise<ChatMessage[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("chat_messages")
    .select(MESSAGE_SELECT)
    .eq("room_id", roomId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(limit);
  return ((data ?? []) as unknown as ChatMessage[]).reverse();
}

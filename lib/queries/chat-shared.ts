// Client-safe chat types + select string (no server-only imports), so client
// components like the realtime hook can use them without pulling in next/headers.

export type ChatMessage = {
  id: string;
  room_id: string;
  sender_id: string | null;
  body: string | null;
  is_announcement: boolean;
  created_at: string;
  sender: {
    full_name: string | null;
    preferred_name: string | null;
    avatar_url: string | null;
  } | null;
};

export const MESSAGE_SELECT =
  "id, room_id, sender_id, body, is_announcement, created_at, sender:profiles(full_name, preferred_name, avatar_url)";

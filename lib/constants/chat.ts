import type { Database } from "@/lib/database.types";

export type ChatRoomType = Database["public"]["Enums"]["chat_room_type"];

export const ROOM_TYPE_LABEL: Record<ChatRoomType, string> = {
  company: "Company",
  event: "Event",
  direct: "Direct",
};

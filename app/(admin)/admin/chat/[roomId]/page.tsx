import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { getRoom, listMessages } from "@/lib/queries/chat";
import { ROOM_TYPE_LABEL } from "@/lib/constants/chat";
import { ChatRoom } from "@/components/chat/chat-room";

export default async function AdminChatRoomPage({
  params,
}: {
  params: { roomId: string };
}) {
  const room = await getRoom(params.roomId);
  if (!room) notFound();
  const messages = await listMessages(params.roomId);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <Link href="/admin/chat" className="text-muted-foreground sm:hidden">
            <ArrowLeft className="h-5 w-5" />
            <span className="sr-only">Back</span>
          </Link>
          <span className="font-semibold">{room.name}</span>
        </div>
        <span className="text-xs text-muted-foreground">
          {ROOM_TYPE_LABEL[room.type]}
          {room.is_archived ? " · Archived" : ""}
        </span>
      </div>
      <div className="min-h-0 flex-1">
        <ChatRoom
          roomId={room.id}
          initialMessages={messages}
          canPost={!room.is_archived}
        />
      </div>
    </div>
  );
}

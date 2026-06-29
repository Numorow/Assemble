import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { getRoom, listMessages } from "@/lib/queries/chat";
import { ChatRoom } from "@/components/chat/chat-room";

export default async function EmployeeChatRoomPage({
  params,
}: {
  params: { roomId: string };
}) {
  const room = await getRoom(params.roomId);
  if (!room) notFound();
  const messages = await listMessages(params.roomId);

  return (
    <div className="-mx-3 flex h-[calc(100dvh-10rem)] flex-col">
      <div className="flex items-center gap-2 border-b px-3 py-2.5">
        <Link href="/app/chat" className="text-muted-foreground">
          <ArrowLeft className="h-5 w-5" />
          <span className="sr-only">Back</span>
        </Link>
        <span className="truncate font-semibold">{room.name}</span>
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

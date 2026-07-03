import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import {
  getRoom,
  listMessages,
  agentIsRoomMember,
  getAgentProfileId,
} from "@/lib/queries/chat";
import { ROOM_TYPE_LABEL } from "@/lib/constants/chat";
import { ChatRoom } from "@/components/chat/chat-room";
import { AgentRoomToggle } from "@/components/agent/agent-room-toggle";

export default async function AdminChatRoomPage({
  params,
}: {
  params: { roomId: string };
}) {
  const room = await getRoom(params.roomId);
  if (!room) notFound();
  const [messages, user, agentInRoom, agentProfileId] = await Promise.all([
    listMessages(params.roomId),
    getSessionUser(),
    agentIsRoomMember(params.roomId),
    getAgentProfileId(),
  ]);
  const canToggleAgent = (user?.roles ?? []).some(
    (r) => r === "super_admin" || r === "admin",
  );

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
        <div className="flex items-center gap-3">
          {canToggleAgent && !room.is_archived && (
            <AgentRoomToggle roomId={room.id} initialEnabled={agentInRoom} />
          )}
          <span className="text-xs text-muted-foreground">
            {ROOM_TYPE_LABEL[room.type]}
            {room.is_archived ? " · Archived" : ""}
          </span>
        </div>
      </div>
      <div className="min-h-0 flex-1">
        <ChatRoom
          roomId={room.id}
          initialMessages={messages}
          canPost={!room.is_archived}
          agentInRoom={agentInRoom}
          agentProfileId={agentProfileId}
        />
      </div>
    </div>
  );
}

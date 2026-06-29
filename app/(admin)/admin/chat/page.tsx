import { redirect } from "next/navigation";
import { MessageSquare } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { listMyRooms } from "@/lib/queries/chat";
import { RoomList } from "@/components/chat/room-list";

export default async function AdminChatIndexPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const rooms = await listMyRooms(user.id);

  return (
    <>
      {/* Mobile: the layout's sidebar is hidden, so show the list here. */}
      <div className="sm:hidden">
        <div className="border-b px-4 py-3 text-sm font-semibold">
          Conversations
        </div>
        <RoomList rooms={rooms} basePath="/admin/chat" />
      </div>
      {/* Desktop: two-pane, this is the empty right-hand state. */}
      <div className="hidden h-full flex-col items-center justify-center gap-2 text-muted-foreground sm:flex">
        <MessageSquare className="h-8 w-8" />
        <p className="text-sm">Select a conversation</p>
      </div>
    </>
  );
}

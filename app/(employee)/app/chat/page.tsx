import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { listMyRooms } from "@/lib/queries/chat";
import { RoomList } from "@/components/chat/room-list";

export const metadata = { title: "Chat" };

export default async function EmployeeChatPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const rooms = await listMyRooms(user.id);

  return (
    <div className="-mx-3 py-1">
      <div className="px-3 pb-2">
        <h1 className="text-xl font-bold tracking-tight">Chat</h1>
      </div>
      <div className="border-t">
        <RoomList rooms={rooms} basePath="/app/chat" />
      </div>
    </div>
  );
}

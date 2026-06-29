import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { listMyRooms } from "@/lib/queries/chat";
import { RoomList } from "@/components/chat/room-list";

export const metadata = { title: "Chat" };

export default async function AdminChatLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const rooms = await listMyRooms(user.id);

  return (
    <div className="flex h-[calc(100vh-7.5rem)] overflow-hidden rounded-lg border bg-card">
      <aside className="hidden w-80 shrink-0 flex-col overflow-y-auto border-r sm:flex">
        <div className="border-b px-4 py-3 text-sm font-semibold">
          Conversations
        </div>
        <RoomList rooms={rooms} basePath="/admin/chat" />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}

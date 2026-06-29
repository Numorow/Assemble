"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Hash, CalendarRange, User, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { RoomListItem } from "@/lib/queries/chat";
import type { ChatRoomType } from "@/lib/constants/chat";

const ICON: Record<ChatRoomType, LucideIcon> = {
  company: Hash,
  event: CalendarRange,
  direct: User,
};

export function RoomList({
  rooms,
  basePath,
}: {
  rooms: RoomListItem[];
  basePath: string;
}) {
  const pathname = usePathname();

  if (!rooms.length) {
    return (
      <div className="p-4 text-sm text-muted-foreground">
        No conversations yet.
      </div>
    );
  }

  return (
    <ul>
      {rooms.map((r) => {
        const Icon = ICON[r.type];
        const active = pathname === `${basePath}/${r.id}`;
        return (
          <li key={r.id}>
            <Link
              href={`${basePath}/${r.id}`}
              className={cn(
                "flex items-center gap-3 border-b px-4 py-3 transition-colors",
                active ? "bg-muted" : "hover:bg-muted/50",
              )}
            >
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-muted">
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "truncate text-sm",
                      r.hasUnread ? "font-semibold" : "font-medium",
                    )}
                  >
                    {r.name}
                  </span>
                  {r.hasUnread && (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                  )}
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {r.lastMessage?.body ?? "No messages yet"}
                </p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Bell,
  CalendarClock,
  MessageSquare,
  Clock,
  Megaphone,
  ListChecks,
  type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useNotifications } from "@/lib/notifications/use-notifications";
import { markNotificationsRead } from "@/app/(employee)/app/actions";
import { DesktopNotificationBridge } from "@/components/notifications/desktop-notification-bridge";
import type { AppNotification } from "@/lib/queries/employee";
import type { Database } from "@/lib/database.types";

type NotifType = Database["public"]["Enums"]["notification_type"];

const ICONS: Partial<Record<NotifType, LucideIcon>> = {
  shift_assigned: CalendarClock,
  shift_changed: CalendarClock,
  shift_cancelled: CalendarClock,
  shift_reminder: CalendarClock,
  clock_reminder: Clock,
  missing_clock_out: Clock,
  timesheet_approved: Clock,
  chat_message: MessageSquare,
  direct_message: MessageSquare,
  mention: MessageSquare,
  announcement: Megaphone,
  task_completed: ListChecks,
  task_assigned: ListChecks,
};

function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d`;
}

export function hrefFor(n: AppNotification, surface: "employee" | "admin"): string {
  const data = (n.data ?? {}) as Record<string, string | undefined>;
  const isChat =
    n.type === "chat_message" ||
    n.type === "direct_message" ||
    n.type === "mention" ||
    n.type === "announcement";
  const isTask = n.type === "task_completed" || n.type === "task_assigned";
  if (isTask) {
    const base = surface === "employee" ? "/app/hitlists" : "/admin/hitlists";
    return data.hitlist_id ? `${base}/${data.hitlist_id}` : base;
  }
  if (surface === "employee") {
    if (isChat) return data.room_id ? `/app/chat/${data.room_id}` : "/app/chat";
    if (n.type === "timesheet_approved") return "/app/timesheets";
    if (n.type.startsWith("shift") || n.type.startsWith("clock") || n.type === "missing_clock_out")
      return data.shift_id ? `/app/roster/${data.shift_id}` : "/app/roster";
    return "/app";
  }
  if (isChat) return data.room_id ? `/admin/chat/${data.room_id}` : "/admin/chat";
  return data.event_id ? `/admin/events/${data.event_id}` : "/admin/schedule";
}

export function NotificationBell({
  userId,
  surface,
  initialItems,
  initialUnread,
}: {
  userId: string;
  surface: "employee" | "admin";
  initialItems: AppNotification[];
  initialUnread: number;
}) {
  const { items, unread, markAllReadLocal } = useNotifications(
    userId,
    initialItems,
    initialUnread,
  );
  const [open, setOpen] = useState(false);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next && unread > 0) {
      markAllReadLocal();
      void markNotificationsRead();
    }
  };

  return (
    <>
      <DesktopNotificationBridge items={items} surface={surface} />
      <DropdownMenu open={open} onOpenChange={onOpenChange}>
        <DropdownMenuTrigger className="relative grid h-10 w-10 place-items-center rounded-full outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
          <span className="sr-only">Notifications</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-80 p-0">
          <div className="border-b px-3 py-2 text-sm font-semibold">Notifications</div>
          {items.length === 0 ? (
            <div className="px-3 py-8 text-center text-sm text-muted-foreground">
              You&apos;re all caught up.
            </div>
          ) : (
            <div className="max-h-96 overflow-y-auto">
              {items.map((n) => {
                const Icon = ICONS[n.type] ?? Bell;
                return (
                  <Link
                    key={n.id}
                    href={hrefFor(n, surface)}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex gap-3 border-b px-3 py-2.5 transition-colors hover:bg-muted/50",
                      !n.read_at && "bg-primary/5",
                    )}
                  >
                    <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-md bg-muted">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-sm font-medium">{n.title}</p>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {timeAgo(n.created_at)}
                        </span>
                      </div>
                      {n.body && (
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {n.body}
                        </p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}

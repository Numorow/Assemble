"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  CalendarDays,
  ListChecks,
  MessageSquare,
  Clock,
  User,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: LucideIcon };

const NAV: NavItem[] = [
  { href: "/app", label: "Home", icon: Home },
  { href: "/app/roster", label: "Roster", icon: CalendarDays },
  { href: "/app/hitlists", label: "Hitlist", icon: ListChecks },
  { href: "/app/chat", label: "Chat", icon: MessageSquare },
  { href: "/app/timesheets", label: "Timesheets", icon: Clock },
  { href: "/app/profile", label: "Profile", icon: User },
];

export function EmployeeBottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-lg border-t bg-background/95 backdrop-blur pb-safe">
      <div className="flex items-stretch justify-around">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/app" ? pathname === "/app" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors",
                active ? "text-foreground" : "text-muted-foreground",
              )}
            >
              <Icon
                className={cn("h-5 w-5", active && "stroke-[2.25]")}
                aria-hidden
              />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

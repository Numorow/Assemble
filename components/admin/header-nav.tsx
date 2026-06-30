"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV } from "@/lib/constants/admin-nav";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** Dashboard (NAV[0]) is rendered separately, next to the logo — not duplicated here. */
const ITEMS = NAV.slice(1);
const DASHBOARD = NAV[0];

/** Rendered in the header's brand cluster, right next to the Assemble logo. */
export function AdminDashboardLink() {
  const pathname = usePathname();
  const active = pathname === DASHBOARD.href;
  const Icon = DASHBOARD.icon;

  return (
    <Link
      href={DASHBOARD.href}
      className={cn(
        "group flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition-all duration-200 ease-out",
        active
          ? "bg-primary font-semibold text-primary-foreground"
          : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
      )}
    >
      <Icon className="h-4 w-4 shrink-0 transition-transform duration-200 ease-out group-hover:scale-110" />
      {DASHBOARD.label}
    </Link>
  );
}

export function AdminHeaderNav({ className }: { className?: string }) {
  const pathname = usePathname();

  return (
    <nav className={cn("hidden items-center gap-1 md:flex", className)}>
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = pathname.startsWith(href);
        return (
          <Tooltip key={href}>
            <TooltipTrigger asChild>
              <Link
                href={href}
                className={cn(
                  "group flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition-all duration-200 ease-out",
                  active
                    ? "bg-primary font-semibold text-primary-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                )}
              >
                <Icon className="h-4 w-4 shrink-0 transition-transform duration-200 ease-out group-hover:scale-110" />
                <span className="hidden xl:inline">{label}</span>
              </Link>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="xl:hidden">
              {label}
            </TooltipContent>
          </Tooltip>
        );
      })}
    </nav>
  );
}

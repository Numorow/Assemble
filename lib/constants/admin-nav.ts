import {
  LayoutDashboard,
  Users,
  CalendarRange,
  CalendarClock,
  Clock,
  ListChecks,
  Banknote,
  MessageSquare,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

export const NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/employees", label: "People", icon: Users },
  { href: "/admin/events", label: "Events", icon: CalendarRange },
  { href: "/admin/schedule", label: "Schedule", icon: CalendarClock },
  { href: "/admin/hitlists", label: "Hitlists", icon: ListChecks },
  { href: "/admin/timesheets", label: "Timesheets", icon: Clock },
  { href: "/admin/payroll", label: "Payroll", icon: Banknote },
  { href: "/admin/insights", label: "Insights", icon: TrendingUp },
  { href: "/admin/chat", label: "Chat", icon: MessageSquare },
  // Audit and Settings live in the profile dropdown (see UserMenu) — they're
  // occasional admin tasks, not everyday destinations.
];

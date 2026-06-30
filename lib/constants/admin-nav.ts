import {
  LayoutDashboard,
  Users,
  CalendarRange,
  CalendarClock,
  Clock,
  Banknote,
  MessageSquare,
  FileText,
  Settings,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

export const NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/employees", label: "Employees", icon: Users },
  { href: "/admin/events", label: "Events", icon: CalendarRange },
  { href: "/admin/schedule", label: "Schedule", icon: CalendarClock },
  { href: "/admin/timesheets", label: "Timesheets", icon: Clock },
  { href: "/admin/payroll", label: "Payroll", icon: Banknote },
  { href: "/admin/chat", label: "Chat", icon: MessageSquare },
  { href: "/admin/audit", label: "Audit", icon: FileText },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

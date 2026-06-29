import type { Database } from "@/lib/database.types";

export type UserRole = Database["public"]["Enums"]["user_role"];

/** Highest privilege first — used to resolve a user's primary role. */
export const ROLE_PRIORITY: UserRole[] = [
  "super_admin",
  "admin",
  "payroll",
  "scheduler",
  "site_lead",
  "read_only_manager",
  "employee",
];

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  scheduler: "Scheduler",
  payroll: "Payroll",
  site_lead: "Site Lead",
  employee: "Crew",
  read_only_manager: "Manager",
};

/** Roles that use the desktop-first admin console. */
export const ADMIN_ROLES: UserRole[] = [
  "super_admin",
  "admin",
  "scheduler",
  "payroll",
  "site_lead",
  "read_only_manager",
];

export function primaryRole(roles: UserRole[]): UserRole | null {
  for (const r of ROLE_PRIORITY) {
    if (roles.includes(r)) return r;
  }
  return roles[0] ?? null;
}

export function isAdminRole(role: UserRole | null): boolean {
  return !!role && ADMIN_ROLES.includes(role);
}

/** Where a user lands after login, based on their primary role. */
export function homePathForRole(role: UserRole | null): string {
  if (!role) return "/login";
  return role === "employee" ? "/app" : "/admin";
}

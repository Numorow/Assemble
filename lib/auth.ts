import "server-only";
import { createClient } from "@/lib/supabase/server";
import { primaryRole, type UserRole } from "@/lib/constants/roles";

export type SessionUser = {
  id: string;
  email: string | null;
  fullName: string | null;
  preferredName: string | null;
  mobile: string | null;
  avatarUrl: string | null;
  roles: UserRole[];
  role: UserRole | null;
  /** employees.id for this profile, if they are an employee record. */
  employeeId: string | null;
};

/**
 * Resolves the signed-in user together with their profile, RBAC roles
 * (from role_assignments), and linked employee record. Returns null when
 * there is no authenticated session.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [profileRes, rolesRes, employeeRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("email, full_name, preferred_name, mobile, avatar_url")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.from("role_assignments").select("role").eq("user_id", user.id),
    supabase.from("employees").select("id").eq("profile_id", user.id).maybeSingle(),
  ]);

  const roles = (rolesRes.data ?? []).map((r) => r.role) as UserRole[];

  return {
    id: user.id,
    email: profileRes.data?.email ?? user.email ?? null,
    fullName: profileRes.data?.full_name ?? null,
    preferredName: profileRes.data?.preferred_name ?? null,
    mobile: profileRes.data?.mobile ?? null,
    avatarUrl: profileRes.data?.avatar_url ?? null,
    roles,
    role: primaryRole(roles),
    employeeId: employeeRes.data?.id ?? null,
  };
}

export function displayName(u: SessionUser): string {
  return u.preferredName || u.fullName || u.email || "User";
}

export function initials(u: SessionUser): string {
  const base = u.fullName || u.preferredName || u.email || "U";
  const parts = base.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

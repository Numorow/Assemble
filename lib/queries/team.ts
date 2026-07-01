import { createClient } from "@/lib/supabase/server";
import { PRESENCE_ROLES } from "@/lib/constants/roles";

export type TeamMember = {
  user_id: string;
  full_name: string | null;
  preferred_name: string | null;
  avatar_url: string | null;
  role: string;
};

/** Admin-tier roster (super_admin/admin, matching PRESENCE_ROLES) for the
 *  presence widget — role_assignments -> profiles, not employees-scoped,
 *  so it also covers admin users who aren't crew/employee records. */
export async function listPresenceRoster(): Promise<TeamMember[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("role_assignments")
    .select(
      "user_id, role, profile:profiles!role_assignments_user_id_fkey(full_name, preferred_name, avatar_url)",
    )
    .in("role", PRESENCE_ROLES);

  const byUser = new Map<string, TeamMember>();
  for (const r of (data ?? []) as unknown as {
    user_id: string;
    role: string;
    profile: {
      full_name: string | null;
      preferred_name: string | null;
      avatar_url: string | null;
    } | null;
  }[]) {
    if (byUser.has(r.user_id)) continue;
    byUser.set(r.user_id, {
      user_id: r.user_id,
      full_name: r.profile?.full_name ?? null,
      preferred_name: r.profile?.preferred_name ?? null,
      avatar_url: r.profile?.avatar_url ?? null,
      role: r.role,
    });
  }
  return Array.from(byUser.values()).sort((a, b) =>
    (a.preferred_name || a.full_name || "").localeCompare(
      b.preferred_name || b.full_name || "",
    ),
  );
}

import { createClient } from "@/lib/supabase/server";
import type { EventStatus } from "@/lib/constants/events";

export type EventListItem = {
  id: string;
  name: string;
  client_name: string | null;
  venue_name: string | null;
  status: EventStatus;
  start_date: string | null;
  end_date: string | null;
  job_number: string | null;
  project_manager: { full_name: string | null } | null;
  site_lead: { full_name: string | null } | null;
};

export async function listEvents(): Promise<EventListItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("events")
    .select(
      "id, name, client_name, venue_name, status, start_date, end_date, job_number, project_manager:profiles!events_project_manager_id_fkey(full_name), site_lead:profiles!events_site_lead_id_fkey(full_name)",
    )
    .order("start_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  return (data ?? []) as unknown as EventListItem[];
}

export type EventDetail = {
  id: string;
  name: string;
  client_name: string | null;
  venue_name: string | null;
  address: string | null;
  start_date: string | null;
  end_date: string | null;
  bump_in_at: string | null;
  bump_out_at: string | null;
  job_number: string | null;
  status: EventStatus;
  notes: string | null;
  project_manager_id: string | null;
  site_lead_id: string | null;
  project_manager: { full_name: string | null } | null;
  site_lead: { full_name: string | null } | null;
  chatRoomId: string | null;
  chatRoomArchived: boolean;
};

export async function getEvent(id: string): Promise<EventDetail | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("events")
    .select(
      "id, name, client_name, venue_name, address, start_date, end_date, bump_in_at, bump_out_at, job_number, status, notes, project_manager_id, site_lead_id, project_manager:profiles!events_project_manager_id_fkey(full_name), site_lead:profiles!events_site_lead_id_fkey(full_name)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;

  const { data: room } = await supabase
    .from("chat_rooms")
    .select("id, is_archived")
    .eq("event_id", id)
    .limit(1)
    .maybeSingle();

  return {
    ...(data as unknown as Omit<EventDetail, "chatRoomId" | "chatRoomArchived">),
    chatRoomId: room?.id ?? null,
    chatRoomArchived: room?.is_archived ?? false,
  };
}

export type EventCrewMember = {
  user_id: string;
  member_role: string;
  profile: { full_name: string | null; avatar_url: string | null } | null;
};

export async function getEventCrew(roomId: string): Promise<EventCrewMember[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("chat_members")
    .select("user_id, member_role, profile:profiles(full_name, avatar_url)")
    .eq("room_id", roomId)
    .is("left_at", null);
  return (data ?? []) as unknown as EventCrewMember[];
}

/** Staff profiles eligible to be project manager / site lead. */
export async function listStaffProfiles(): Promise<
  { id: string; full_name: string | null; email: string | null }[]
> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("role_assignments")
    // role_assignments has two FKs to profiles (user_id, granted_by) — the
    // embed must name the user_id one or PostgREST rejects it as ambiguous.
    .select("user_id, profile:profiles!role_assignments_user_id_fkey(id, full_name, email)")
    .in("role", ["super_admin", "admin", "scheduler", "site_lead"]);

  const seen = new Set<string>();
  const out: { id: string; full_name: string | null; email: string | null }[] = [];
  for (const row of data ?? []) {
    const p = (row as unknown as { profile: { id: string; full_name: string | null; email: string | null } | null })
      .profile;
    if (p && !seen.has(p.id)) {
      seen.add(p.id);
      out.push(p);
    }
  }
  return out.sort((a, b) => (a.full_name ?? "").localeCompare(b.full_name ?? ""));
}

"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { EVENT_MANAGER_ROLES, type EventStatus } from "@/lib/constants/events";

type Result<T = unknown> = { ok?: boolean; error?: string } & T;

async function requireEventManager() {
  const u = await getSessionUser();
  if (!u || !u.roles.some((r) => (EVENT_MANAGER_ROLES as readonly string[]).includes(r)))
    return null;
  return u;
}

export type EventInput = {
  name: string;
  clientName?: string;
  venueName?: string;
  address?: string;
  startDate?: string;
  endDate?: string;
  bumpInAt?: string;
  bumpOutAt?: string;
  projectManagerId?: string;
  siteLeadId?: string;
  jobNumber?: string;
  status?: EventStatus;
  notes?: string;
};

function toRow(input: EventInput) {
  return {
    name: input.name.trim(),
    client_name: input.clientName || null,
    venue_name: input.venueName || null,
    address: input.address || null,
    start_date: input.startDate || null,
    end_date: input.endDate || null,
    bump_in_at: input.bumpInAt || null,
    bump_out_at: input.bumpOutAt || null,
    project_manager_id: input.projectManagerId || null,
    site_lead_id: input.siteLeadId || null,
    job_number: input.jobNumber || null,
    notes: input.notes || null,
  };
}

export async function createEvent(
  input: EventInput,
): Promise<Result<{ id?: string }>> {
  const user = await requireEventManager();
  if (!user) return { error: "Not authorised" };
  if (!input.name?.trim()) return { error: "Event name is required" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .insert({
      ...toRow(input),
      status: input.status ?? "draft",
      created_by: user.id,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };

  // The handle_new_event trigger creates the site chat and adds PM + site lead.
  // Add the creator too — but chat_members INSERT is RLS-gated to is_admin()
  // (super_admin/admin), so only attempt it for admins to avoid a silent RLS
  // rejection. Schedulers rely on being PM/site lead, or an admin adding them.
  const creatorIsAdmin = user.roles.some(
    (r) => r === "super_admin" || r === "admin",
  );
  if (creatorIsAdmin) {
    const { data: room } = await supabase
      .from("chat_rooms")
      .select("id")
      .eq("event_id", data.id)
      .maybeSingle();
    if (room) {
      const { error: memErr } = await supabase
        .from("chat_members")
        .upsert(
          { room_id: room.id, user_id: user.id, member_role: "admin", is_essential: false },
          { onConflict: "room_id,user_id" },
        );
      if (memErr)
        console.error(
          "createEvent: creator chat membership failed:",
          memErr.message,
        );
    }
  }

  revalidatePath("/admin/events");
  return { ok: true, id: data.id };
}

export async function joinEventChat(roomId: string): Promise<Result> {
  const user = await getSessionUser();
  // chat_members INSERT is RLS-gated to is_admin() (super_admin/admin).
  const isAdmin =
    !!user && user.roles.some((r) => r === "super_admin" || r === "admin");
  if (!isAdmin) return { error: "Only admins can join a site chat directly" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("chat_members")
    .upsert(
      { room_id: roomId, user_id: user!.id, member_role: "admin", is_essential: false },
      { onConflict: "room_id,user_id" },
    );
  if (error)
    return {
      error:
        error.code === "42501"
          ? "You don't have permission to join this chat."
          : error.message,
    };
  return { ok: true };
}

export async function updateEvent(
  id: string,
  input: EventInput,
): Promise<Result> {
  const user = await requireEventManager();
  if (!user) return { error: "Not authorised" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("events")
    .update({ ...toRow(input), ...(input.status ? { status: input.status } : {}) })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/events");
  revalidatePath(`/admin/events/${id}`);
  return { ok: true };
}

export async function updateEventStatus(
  id: string,
  status: EventStatus,
): Promise<Result> {
  const user = await requireEventManager();
  if (!user) return { error: "Not authorised" };

  const supabase = await createClient();
  const { error } = await supabase.from("events").update({ status }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/events");
  revalidatePath(`/admin/events/${id}`);
  return { ok: true };
}

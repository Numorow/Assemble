"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { awstLocalInputToIso } from "@/lib/time/awst";

type Result<T = unknown> = { ok?: boolean; error?: string } & T;

function friendly(error: { code?: string; message: string }): string {
  if (error.code === "42501")
    return error.message || "You don't have access to do that.";
  return error.message;
}

function revalidateEmployee(shiftId?: string) {
  revalidatePath("/app");
  revalidatePath("/app/roster");
  if (shiftId) revalidatePath(`/app/roster/${shiftId}`);
}

export async function respondToShift(
  shiftId: string,
  accept: boolean,
): Promise<Result> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_to_shift", {
    p_shift_id: shiftId,
    p_accept: accept,
  });
  if (error) return { error: friendly(error) };
  revalidateEmployee(shiftId);
  return { ok: true };
}

export type ClockActionKind =
  | "clock_in"
  | "start_break"
  | "end_break"
  | "clock_out";

export async function clockAction(
  shiftId: string,
  action: ClockActionKind,
  opts: { lat?: number; lng?: number; note?: string; userAgent?: string } = {},
): Promise<Result> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("clock_action", {
    p_shift_id: shiftId,
    p_action: action,
    p_lat: opts.lat,
    p_lng: opts.lng,
    p_note: opts.note,
    p_device: opts.userAgent ? { user_agent: opts.userAgent } : undefined,
  });
  if (error) return { error: friendly(error) };
  revalidateEmployee(shiftId);
  return { ok: true };
}

/** Ad-hoc clock-in with no rostered shift: the RPC creates an unscheduled
 *  shift (optionally attributed to an event) plus the open clock entry.
 *  Break / clock-out then run through the normal clockAction flow. */
export async function clockInUnscheduled(
  opts: { eventId?: string; lat?: number; lng?: number; userAgent?: string } = {},
): Promise<Result> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  if (!user.employeeId) return { error: "No crew profile linked yet" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("clock_in_unscheduled", {
    p_event_id: opts.eventId,
    p_lat: opts.lat,
    p_lng: opts.lng,
    p_device: opts.userAgent ? { user_agent: opts.userAgent } : undefined,
  });
  if (error) return { error: friendly(error) };
  revalidateEmployee();
  return { ok: true };
}

export async function markNotificationsRead(ids?: string[]): Promise<Result> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  const supabase = await createClient();
  let q = supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("recipient_id", user.id)
    .is("read_at", null);
  if (ids && ids.length) q = q.in("id", ids);
  const { error } = await q;
  if (error) return { error: error.message };
  revalidatePath("/app");
  revalidatePath("/admin");
  return { ok: true };
}

export async function updateMyProfile(input: {
  fullName?: string;
  preferredName?: string;
  mobile?: string;
}): Promise<Result> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  const supabase = await createClient();
  const patch: {
    full_name?: string | null;
    preferred_name: string | null;
    mobile: string | null;
  } = {
    preferred_name: input.preferredName?.trim() || null,
    mobile: input.mobile?.trim() || null,
  };
  // Only touch full_name when the caller supplies it (so partial updates don't wipe it).
  if (input.fullName !== undefined) patch.full_name = input.fullName.trim() || null;
  const { error } = await supabase.from("profiles").update(patch).eq("id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/app/profile");
  revalidatePath("/admin/account");
  return { ok: true };
}

/** Persist a new avatar URL (file already uploaded to the `avatars` bucket client-side). */
export async function setMyAvatarUrl(url: string): Promise<Result> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  // Only accept public URLs from our own avatars bucket — never an arbitrary string.
  const prefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/`;
  if (!url.startsWith(prefix)) return { error: "Invalid avatar URL" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: url })
    .eq("id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/app/profile");
  revalidatePath("/admin/account");
  return { ok: true };
}

export async function updateMyEmergencyContact(input: {
  name?: string;
  phone?: string;
  relationship?: string;
}): Promise<Result> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  if (!user.employeeId) return { error: "No crew profile linked yet" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("employees")
    .update({
      emergency_contact_name: input.name?.trim() || null,
      emergency_contact_phone: input.phone?.trim() || null,
      emergency_contact_relationship: input.relationship?.trim() || null,
    })
    .eq("id", user.employeeId);
  if (error) return { error: error.message };
  revalidatePath("/app/profile");
  return { ok: true };
}

export async function addAvailability(input: {
  startLocal: string;
  endLocal: string;
  kind: string;
  note?: string;
}): Promise<Result> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  if (!user.employeeId) return { error: "No crew profile linked yet" };
  const start = awstLocalInputToIso(input.startLocal);
  const end = awstLocalInputToIso(input.endLocal);
  if (new Date(start) >= new Date(end))
    return { error: "End must be after start" };
  const supabase = await createClient();
  const { error } = await supabase.from("availability").insert({
    employee_id: user.employeeId,
    start_at: start,
    end_at: end,
    kind: input.kind,
    note: input.note?.trim() || null,
  });
  if (error) return { error: error.message };
  revalidatePath("/app/profile");
  return { ok: true };
}

export async function updateAvailability(
  id: string,
  input: { startLocal: string; endLocal: string; kind: string; note?: string },
): Promise<Result> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  if (!user.employeeId) return { error: "No crew profile linked yet" };
  const start = awstLocalInputToIso(input.startLocal);
  const end = awstLocalInputToIso(input.endLocal);
  if (new Date(start) >= new Date(end))
    return { error: "End must be after start" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("availability")
    .update({
      start_at: start,
      end_at: end,
      kind: input.kind,
      note: input.note?.trim() || null,
    })
    .eq("id", id)
    .eq("employee_id", user.employeeId);
  if (error) return { error: error.message };
  revalidatePath("/app/profile");
  return { ok: true };
}

export async function deleteAvailability(id: string): Promise<Result> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  if (!user.employeeId) return { error: "No crew profile linked yet" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("availability")
    .delete()
    .eq("id", id)
    .eq("employee_id", user.employeeId);
  if (error) return { error: error.message };
  revalidatePath("/app/profile");
  return { ok: true };
}

const addLicenceSchema = z
  .object({
    licenceTypeId: z.string().uuid().optional(),
    otherDescription: z.string().trim().min(1).max(120).optional(),
    number: z.string().trim().max(60).optional(),
    issuedDate: z.string().optional(),
    expiryDate: z.string().optional(),
    noExpiry: z.boolean().optional(),
    storagePath: z.string().min(1),
    originalFilename: z.string().min(1),
    mimeType: z.string().optional(),
    sizeBytes: z.number().optional(),
  })
  // exactly one of: a known type, or an "Other" description
  .refine((v) => !!v.licenceTypeId !== !!v.otherDescription, {
    message: "Pick a licence type or describe it",
  });

/** Employee self-reports a licence: the file is already uploaded client-side
 *  to the `documents` bucket (same flow as DocumentManager). Creates the
 *  `documents` row then the `licences` row pointing at it. Always
 *  verified: false — RLS also enforces this server-side as defense-in-depth. */
export async function addMyLicence(
  input: z.infer<typeof addLicenceSchema>,
): Promise<Result<{ id?: string }>> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  if (!user.employeeId) return { error: "No crew profile linked yet" };

  const parsed = addLicenceSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid licence details" };
  const v = parsed.data;

  const supabase = await createClient();
  const { data: doc, error: docErr } = await supabase
    .from("documents")
    .insert({
      owner_employee_id: user.employeeId,
      uploaded_by: user.id,
      kind: "Licence",
      storage_path: v.storagePath,
      original_filename: v.originalFilename,
      mime_type: v.mimeType ?? null,
      size_bytes: v.sizeBytes ?? null,
    })
    .select("id")
    .single();
  if (docErr || !doc) return { error: docErr?.message ?? "Couldn't save document" };

  const { data: lic, error: licErr } = await supabase
    .from("licences")
    .insert({
      employee_id: user.employeeId,
      licence_type_id: v.licenceTypeId ?? null,
      other_description: v.otherDescription ?? null,
      document_id: doc.id,
      number: v.number?.trim() || null,
      issued_date: v.issuedDate || null,
      expiry_date: v.noExpiry ? null : v.expiryDate || null,
      no_expiry: v.noExpiry ?? false,
      verified: false,
    })
    .select("id")
    .single();
  if (licErr) return { error: licErr.message };

  revalidatePath("/app/profile");
  return { ok: true, id: lic?.id };
}

export async function deleteMyLicence(id: string): Promise<Result> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in" };
  if (!user.employeeId) return { error: "No crew profile linked yet" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("licences")
    .delete()
    .eq("id", id)
    .eq("employee_id", user.employeeId);
  if (error) return { error: error.message };
  revalidatePath("/app/profile");
  return { ok: true };
}

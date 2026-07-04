"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { isAdminRole, ASSIGNABLE_ROLES, type AssignableRole } from "@/lib/constants/roles";
import type { EmployeeStatus, EmploymentType } from "@/lib/constants/employees";
import { sendEmail } from "@/lib/email/resend";
import { buildInviteEmail } from "@/lib/email/invite-email";

type ActionResult<T = unknown> = {
  ok?: boolean;
  error?: string;
} & T;

async function requireAdmin() {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) return null;
  return user;
}

function siteUrlFromHeaders(): string {
  const h = headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

const inviteEmployeeSchema = z.object({
  email: z.string().trim().email(),
  fullName: z.string().trim().min(1).max(200),
  mobile: z.string().trim().max(30).optional().or(z.literal("")),
  employmentType: z
    .enum(["full_time", "part_time", "casual", "contractor"])
    .optional()
    .or(z.literal("")),
  classificationId: z.string().uuid().optional().or(z.literal("")),
});

export async function inviteEmployee(input: {
  email: string;
  fullName: string;
  mobile?: string;
  employmentType?: EmploymentType | "";
  classificationId?: string;
}): Promise<
  ActionResult<{
    onboardingLink?: string;
    emailSent?: boolean;
    emailError?: string;
  }>
> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Not authorised" };

  const parsed = inviteEmployeeSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid employee details" };

  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return { error: "Session expired — sign in again" };

  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/invite-employee`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          email: parsed.data.email,
          fullName: parsed.data.fullName,
          mobile: parsed.data.mobile || null,
          employmentType: parsed.data.employmentType || null,
          classificationId: parsed.data.classificationId || null,
          siteUrl: siteUrlFromHeaders(),
        }),
      },
    );
    const out = (await res.json().catch(() => ({}))) as {
      error?: string;
      onboardingLink?: string;
    };
    if (!res.ok)
      return {
        error:
          out.error ??
          (res.status === 404
            ? "Invites aren't enabled yet — deploy the invite-employee function."
            : "Invite failed"),
      };
    revalidatePath("/admin/employees");

    // Email the invite. The emailed link goes through the /auth/link bridge on
    // the canonical domain so inbox scanners can't consume the one-time token;
    // the copyable link stays as a manual fallback either way.
    let emailSent = false;
    let emailError: string | undefined;
    const tokenHash = out.onboardingLink
      ? new URL(out.onboardingLink).searchParams.get("token_hash")
      : null;
    if (tokenHash) {
      const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://kyronassemble.app";
      const emailLink = `${site}/auth/link?token_hash=${tokenHash}&type=invite&next=%2Fwelcome`;
      const firstName = parsed.data.fullName.trim().split(/\s+/)[0];
      const mail = buildInviteEmail({ firstName, link: emailLink });
      const sendRes = await sendEmail({ to: parsed.data.email, ...mail });
      emailSent = sendRes.ok;
      if (!sendRes.ok) emailError = sendRes.error;
    } else {
      emailError = "No invite token returned";
    }

    return { ok: true, onboardingLink: out.onboardingLink, emailSent, emailError };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Invite failed" };
  }
}

export async function updateEmployeeStatus(
  employeeId: string,
  status: EmployeeStatus,
): Promise<ActionResult> {
  if (!(await requireAdmin())) return { error: "Not authorised" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("employees")
    .update({
      status,
      archived_at: status === "archived" ? new Date().toISOString() : null,
    })
    .eq("id", employeeId);
  if (error) return { error: error.message };
  revalidatePath("/admin/employees");
  revalidatePath(`/admin/employees/${employeeId}`);
  return { ok: true };
}

/**
 * Permanently delete an employee, their profile and login. Guarded: refuses if
 * the employee has any shift / timesheet / clock history (archive those instead).
 * The privileged delete (auth user + cascading rows) runs in the delete-employee
 * edge function under the service role.
 */
export async function deleteEmployee(
  employeeId: string,
  opts: { force?: boolean } = {},
): Promise<ActionResult<{ canForce?: boolean }>> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Not authorised" };

  if (!z.string().uuid().safeParse(employeeId).success) {
    return { error: "Invalid employee" };
  }

  const force = opts.force === true;
  const isSuperAdmin = admin.roles.includes("super_admin");
  if (force && !isSuperAdmin)
    return { error: "Only a super admin can permanently delete a user with history." };

  const supabase = await createClient();
  // A normal delete refuses anyone with operational history; a super admin can
  // force it (the edge function then detaches that history).
  if (!force) {
    const [shiftsRes, timesheetsRes, clockRes] = await Promise.all([
      supabase
        .from("shifts")
        .select("id", { count: "exact", head: true })
        .eq("assigned_employee_id", employeeId),
      supabase
        .from("timesheets")
        .select("id", { count: "exact", head: true })
        .eq("employee_id", employeeId),
      supabase
        .from("clock_entries")
        .select("id", { count: "exact", head: true })
        .eq("employee_id", employeeId),
    ]);
    const history =
      (shiftsRes.count ?? 0) + (timesheetsRes.count ?? 0) + (clockRes.count ?? 0);
    if (history > 0)
      return {
        error: isSuperAdmin
          ? `This person has ${history} shift/timesheet/clock record(s). Permanently deleting them keeps that history but unlinks it — this can't be undone.`
          : `This employee has ${history} shift/timesheet/clock record(s). Archive them instead of deleting.`,
        canForce: isSuperAdmin,
      };
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return { error: "Session expired — sign in again" };

  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/delete-employee`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ employeeId, force }),
      },
    );
    const out = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok)
      return {
        error:
          out.error ??
          (res.status === 404
            ? "Delete isn't enabled yet — deploy the delete-employee function."
            : "Delete failed"),
      };
    revalidatePath("/admin/employees");
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Delete failed" };
  }
}

const upgradeRoleSchema = z.object({
  employeeId: z.string().uuid(),
  targetProfileId: z.string().uuid(),
  newRole: z.enum(["admin", "scheduler", "employee"]),
});

/**
 * Promotes/demotes a user between Employee, Scheduler and Admin tiers.
 * Super Admin is never assignable here — that stays a manual DB operation.
 * Self-role-change is blocked for everyone, including Super Admin, both here
 * and at the DB layer (see role_assignments_super_admin_lockdown migration).
 */
export async function upgradeUserRole(
  input: z.infer<typeof upgradeRoleSchema>,
): Promise<ActionResult> {
  const actor = await getSessionUser();
  if (!actor || actor.role !== "super_admin") return { error: "Not authorised" };

  const parsed = upgradeRoleSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request" };
  const { employeeId, targetProfileId, newRole } = parsed.data;

  if (targetProfileId === actor.id) {
    return { error: "You can't change your own role." };
  }
  if (!ASSIGNABLE_ROLES.includes(newRole as AssignableRole)) {
    return { error: "Invalid target role" };
  }

  const supabase = await createClient();

  const { error: delErr } = await supabase
    .from("role_assignments")
    .delete()
    .eq("user_id", targetProfileId)
    .in("role", ["admin", "scheduler"]);
  if (delErr) return { error: delErr.message };

  if (newRole !== "employee") {
    const { error: insErr } = await supabase.from("role_assignments").insert({
      user_id: targetProfileId,
      role: newRole,
      granted_by: actor.id,
    });
    if (insErr) return { error: insErr.message };
  }

  revalidatePath(`/admin/employees/${employeeId}`);
  return { ok: true };
}

export async function setOnboardingComplete(
  employeeId: string,
  complete: boolean,
): Promise<ActionResult> {
  if (!(await requireAdmin())) return { error: "Not authorised" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("employees")
    .update({ onboarding_complete: complete })
    .eq("id", employeeId);
  if (error) return { error: error.message };
  revalidatePath(`/admin/employees/${employeeId}`);
  return { ok: true };
}

/**
 * Super-admin-only: set another user's profile photo. The upload itself goes
 * to the target's folder in the avatars bucket (storage policy
 * `avatars_super_admin_manage_*` permits that for super admins); this action
 * persists the resulting public URL onto their profile.
 */
export async function setEmployeeAvatarUrl(
  profileId: string,
  url: string,
): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user || user.role !== "super_admin") return { error: "Not authorised" };
  if (!z.string().uuid().safeParse(profileId).success)
    return { error: "Invalid profile" };

  const prefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/`;
  if (!url.startsWith(prefix)) return { error: "Invalid avatar URL" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: url })
    .eq("id", profileId);
  if (error) return { error: error.message };
  revalidatePath("/admin/employees");
  return { ok: true };
}

export async function updateEmployeeDetails(
  employeeId: string,
  profileId: string,
  input: {
    fullName?: string;
    preferredName?: string;
    mobile?: string;
    employmentType?: EmploymentType | "";
    classificationId?: string;
    startDate?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    emergencyContactRelationship?: string;
    internalNotes?: string;
  },
): Promise<ActionResult> {
  if (!(await requireAdmin())) return { error: "Not authorised" };
  const supabase = await createClient();

  const { error: empErr } = await supabase
    .from("employees")
    .update({
      employment_type: input.employmentType || null,
      classification_id: input.classificationId || null,
      start_date: input.startDate || null,
      emergency_contact_name: input.emergencyContactName || null,
      emergency_contact_phone: input.emergencyContactPhone || null,
      emergency_contact_relationship: input.emergencyContactRelationship || null,
      internal_notes: input.internalNotes || null,
    })
    .eq("id", employeeId);
  if (empErr) return { error: empErr.message };

  const { error: profErr } = await supabase
    .from("profiles")
    .update({
      full_name: input.fullName || null,
      preferred_name: input.preferredName || null,
      mobile: input.mobile || null,
    })
    .eq("id", profileId);
  if (profErr) return { error: profErr.message };

  revalidatePath("/admin/employees");
  revalidatePath(`/admin/employees/${employeeId}`);
  return { ok: true };
}

const addDocumentSchema = z.object({
  employeeId: z.string().uuid(),
  kind: z.string().trim().min(1).max(150),
  storagePath: z.string().min(1),
  originalFilename: z.string().min(1),
  mimeType: z.string().optional(),
  sizeBytes: z.number().optional(),
});

/** Record a document uploaded (client-side) to the `documents` bucket on an
 *  employee's behalf. Storage RLS limits the upload itself to is_admin(). */
export async function addEmployeeDocument(
  input: z.infer<typeof addDocumentSchema>,
): Promise<ActionResult> {
  const user = await requireAdmin();
  if (!user) return { error: "Not authorised" };
  const parsed = addDocumentSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid document details" };
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("documents").insert({
    owner_employee_id: v.employeeId,
    uploaded_by: user.id,
    kind: v.kind,
    storage_path: v.storagePath,
    original_filename: v.originalFilename,
    mime_type: v.mimeType ?? null,
    size_bytes: v.sizeBytes ?? null,
  });
  if (error) return { error: error.message };
  revalidatePath(`/admin/employees/${v.employeeId}`);
  return { ok: true };
}

export async function deleteEmployeeDocument(
  id: string,
  employeeId: string,
): Promise<ActionResult> {
  if (!(await requireAdmin())) return { error: "Not authorised" };
  const supabase = await createClient();
  const { data: doc, error: readErr } = await supabase
    .from("documents")
    .select("storage_path")
    .eq("id", id)
    .eq("owner_employee_id", employeeId)
    .maybeSingle();
  if (readErr) return { error: readErr.message };
  if (!doc) return { error: "Document not found" };
  const { error } = await supabase
    .from("documents")
    .delete()
    .eq("id", id)
    .eq("owner_employee_id", employeeId);
  if (error) return { error: error.message };
  await supabase.storage.from("documents").remove([doc.storage_path]);
  revalidatePath(`/admin/employees/${employeeId}`);
  return { ok: true };
}

export async function addLicence(input: {
  employeeId: string;
  licenceTypeId?: string;
  otherDescription?: string;
  number?: string;
  expiryDate?: string;
  noExpiry?: boolean;
}): Promise<ActionResult> {
  if (!(await requireAdmin())) return { error: "Not authorised" };
  const other = input.otherDescription?.trim() || null;
  if (!input.licenceTypeId === !other)
    return { error: "Pick a licence type or describe it" };
  const supabase = await createClient();
  const { error } = await supabase.from("licences").insert({
    employee_id: input.employeeId,
    licence_type_id: input.licenceTypeId || null,
    other_description: other,
    number: input.number?.trim() || null,
    expiry_date: input.noExpiry ? null : input.expiryDate || null,
    no_expiry: input.noExpiry ?? false,
  });
  if (error) return { error: error.message };
  revalidatePath(`/admin/employees/${input.employeeId}`);
  return { ok: true };
}

export async function setLicenceVerified(
  id: string,
  verified: boolean,
  employeeId: string,
): Promise<ActionResult> {
  if (!(await requireAdmin())) return { error: "Not authorised" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("licences")
    .update({ verified })
    .eq("id", id)
    .eq("employee_id", employeeId);
  if (error) return { error: error.message };
  revalidatePath(`/admin/employees/${employeeId}`);
  return { ok: true };
}

export async function deleteLicence(
  id: string,
  employeeId: string,
): Promise<ActionResult> {
  if (!(await requireAdmin())) return { error: "Not authorised" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("licences")
    .delete()
    .eq("id", id)
    .eq("employee_id", employeeId);
  if (error) return { error: error.message };
  revalidatePath(`/admin/employees/${employeeId}`);
  return { ok: true };
}

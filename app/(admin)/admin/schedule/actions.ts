"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import {
  SCHEDULE_MANAGER_ROLES,
  UNLOCK_ROLES,
  type ShiftInput,
} from "@/lib/constants/shifts";
import {
  awstLocalInputToIso,
  moveIsoRangeToDay,
  formatAwstDate,
  formatAwstTime,
} from "@/lib/time/awst";
import { sendEmail } from "@/lib/email/resend";

type Result<T = unknown> = { ok?: boolean; error?: string } & T;

async function requireScheduler() {
  const u = await getSessionUser();
  if (
    !u ||
    !u.roles.some((r) => (SCHEDULE_MANAGER_ROLES as readonly string[]).includes(r))
  )
    return null;
  return u;
}

function canUnlock(roles: string[]): boolean {
  return roles.some((r) => (UNLOCK_ROLES as readonly string[]).includes(r));
}

function toRow(input: ShiftInput) {
  return {
    // "" preserves-as-null: only unscheduled shifts can legitimately have no
    // event, and their edit dialog keeps the event field locked/empty.
    event_id: input.eventId || null,
    assigned_employee_id: input.assignedEmployeeId || null,
    classification_id: input.classificationId || null,
    start_at: awstLocalInputToIso(input.startLocal),
    end_at: awstLocalInputToIso(input.endLocal),
    break_minutes: input.breakMinutes ?? 0,
    location: input.location || null,
    report_to: input.reportTo || null,
    notes: input.notes || null,
  };
}

type Guarded = { locked: boolean; start_at: string; end_at: string };

// Re-reads the shift and enforces the app-layer lock guard.
async function loadGuard(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  id: string,
  roles: string[],
): Promise<Guarded | { error: string }> {
  const { data, error } = await supabase
    .from("shifts")
    .select("locked, start_at, end_at")
    .eq("id", id)
    .maybeSingle();
  if (error) return { error: error.message };
  if (!data) return { error: "Shift not found" };
  if (data.locked && !canUnlock(roles)) return { error: "Shift is locked" };
  return data as Guarded;
}

export async function createShift(
  input: ShiftInput,
): Promise<Result<{ id?: string }>> {
  const user = await requireScheduler();
  if (!user) return { error: "Not authorised" };
  if (!input.eventId) return { error: "Event is required" };
  const row = toRow(input);
  if (new Date(row.start_at) >= new Date(row.end_at))
    return { error: "End must be after start" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shifts")
    .insert({ ...row, created_by: user.id })
    .select("id")
    .single();
  if (error) return { error: error.message };
  revalidatePath("/admin/schedule");
  revalidatePath(`/admin/events/${input.eventId}`);
  return { ok: true, id: data.id };
}

export async function updateShift(
  id: string,
  input: ShiftInput,
): Promise<Result> {
  const user = await requireScheduler();
  if (!user) return { error: "Not authorised" };
  const supabase = await createClient();
  const guard = await loadGuard(supabase, id, user.roles);
  if ("error" in guard) return { error: guard.error };
  const row = toRow(input);
  if (new Date(row.start_at) >= new Date(row.end_at))
    return { error: "End must be after start" };
  const { error } = await supabase.from("shifts").update(row).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/schedule");
  if (input.eventId) revalidatePath(`/admin/events/${input.eventId}`);
  return { ok: true };
}

/** §16.6 — move to another AWST day, preserving start/end wall-clock time. */
export async function moveShift(
  id: string,
  targetDayKey: string,
): Promise<Result> {
  const user = await requireScheduler();
  if (!user) return { error: "Not authorised" };
  const supabase = await createClient();
  const guard = await loadGuard(supabase, id, user.roles);
  if ("error" in guard) return { error: guard.error };
  const { start, end } = moveIsoRangeToDay(
    guard.start_at,
    guard.end_at,
    targetDayKey,
  );
  const { error } = await supabase
    .from("shifts")
    .update({ start_at: start, end_at: end })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/schedule");
  return { ok: true };
}

export async function assignEmployee(
  id: string,
  employeeId: string | null,
): Promise<Result> {
  const user = await requireScheduler();
  if (!user) return { error: "Not authorised" };
  const supabase = await createClient();
  const guard = await loadGuard(supabase, id, user.roles);
  if ("error" in guard) return { error: guard.error };
  // Assigning fires on_shift_assignment -> adds the crew to the event chat.
  const { error } = await supabase
    .from("shifts")
    .update({ assigned_employee_id: employeeId })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/schedule");
  return { ok: true };
}

export async function setLock(id: string, locked: boolean): Promise<Result> {
  const user = await requireScheduler();
  if (!user) return { error: "Not authorised" };
  if (!locked && !canUnlock(user.roles))
    return { error: "Only admins can unlock shifts" };
  const supabase = await createClient();
  const { error } = await supabase.from("shifts").update({ locked }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/schedule");
  return { ok: true };
}

export async function cancelShift(id: string): Promise<Result> {
  const user = await requireScheduler();
  if (!user) return { error: "Not authorised" };
  const supabase = await createClient();
  const guard = await loadGuard(supabase, id, user.roles);
  if ("error" in guard) return { error: guard.error };
  const { error } = await supabase
    .from("shifts")
    .update({ confirm_status: "cancelled" })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/schedule");
  return { ok: true };
}

const PAST_SHIFT_DELETE_ERROR =
  "This shift has already started — cancel it instead of deleting.";

export async function deleteDraftShift(id: string): Promise<Result> {
  const user = await requireScheduler();
  if (!user) return { error: "Not authorised" };
  const supabase = await createClient();
  const { data } = await supabase
    .from("shifts")
    .select("locked, published_at, start_at")
    .eq("id", id)
    .maybeSingle();
  if (!data) return { error: "Shift not found" };
  if (data.locked && !canUnlock(user.roles)) return { error: "Shift is locked" };
  if (data.published_at)
    return { error: "Published shift — cancel it instead of deleting" };
  if (data.start_at <= new Date().toISOString())
    return { error: PAST_SHIFT_DELETE_ERROR };
  const { error } = await supabase.from("shifts").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/schedule");
  return { ok: true };
}

/**
 * Hard-deletes a shift from the schedule. Only shifts that haven't started
 * yet can be deleted — historical/in-progress shifts must be cancelled so the
 * worked record survives. Child rows (placeholder timesheets, clock entries,
 * shift_audit) go with it via ON DELETE CASCADE, which is why the optional
 * snapshot is written to audit_logs — the one place cascade can't reach.
 */
export async function deleteShift(
  id: string,
  opts: { saveAudit?: boolean } = {},
): Promise<Result> {
  const user = await requireScheduler();
  if (!user) return { error: "Not authorised" };
  const supabase = await createClient();
  const guard = await loadGuard(supabase, id, user.roles);
  if ("error" in guard) return { error: guard.error };

  if (guard.start_at <= new Date().toISOString())
    return { error: PAST_SHIFT_DELETE_ERROR };

  if (opts.saveAudit) {
    const [{ data: shift, error: shiftErr }, clockRes, tsRes] =
      await Promise.all([
        supabase
          .from("shifts")
          .select(
            "*, event:events!shifts_event_id_fkey(name), " +
              "employee:employees!shifts_assigned_employee_id_fkey(profile:profiles(full_name, preferred_name))",
          )
          .eq("id", id)
          .maybeSingle(),
        supabase
          .from("clock_entries")
          .select("id", { count: "exact", head: true })
          .eq("shift_id", id),
        supabase
          .from("timesheets")
          .select("id", { count: "exact", head: true })
          .eq("shift_id", id),
      ]);
    if (shiftErr || !shift)
      return { error: shiftErr?.message ?? "Shift not found" };
    const { event, employee, ...shiftRow } = shift as unknown as Record<
      string,
      unknown
    > & {
      event: { name: string } | null;
      employee: { profile: { full_name: string | null; preferred_name: string | null } | null } | null;
    };
    const { error: auditErr } = await supabase.from("audit_logs").insert({
      actor_id: user.id,
      entity_type: "shift",
      entity_id: id,
      action: "SHIFT_DELETED",
      before: {
        ...shiftRow,
        event_name: event?.name ?? null,
        employee_name:
          employee?.profile?.preferred_name ??
          employee?.profile?.full_name ??
          null,
        timesheet_count: tsRes.count ?? 0,
        clock_entry_count: clockRes.count ?? 0,
      },
    });
    if (auditErr)
      return {
        error: `Couldn't save the shift to the audit log, so it wasn't deleted: ${auditErr.message}`,
      };
  }

  const { error } = await supabase.from("shifts").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/schedule");
  return { ok: true };
}

export async function publishShifts(
  ids: string[],
): Promise<Result<{ count?: number }>> {
  const user = await requireScheduler();
  if (!user) return { error: "Not authorised" };
  if (!ids.length) return { error: "No shifts selected" };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("shifts")
    .update(
      { published_at: new Date().toISOString(), confirm_status: "sent" },
      { count: "exact" },
    )
    .in("id", ids)
    .in("confirm_status", ["not_sent", "viewed"]); // don't clobber accepted/declined
  if (error) return { error: error.message };
  revalidatePath("/admin/schedule");
  return { ok: true, count: count ?? 0 };
}

export async function unpublishShifts(ids: string[]): Promise<Result> {
  const user = await requireScheduler();
  if (!user) return { error: "Not authorised" };
  if (!ids.length) return { error: "No shifts selected" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("shifts")
    .update({ published_at: null, confirm_status: "not_sent" })
    .in("id", ids)
    .in("confirm_status", ["sent", "viewed", "no_response"]);
  if (error) return { error: error.message };
  revalidatePath("/admin/schedule");
  return { ok: true };
}

export async function duplicateShift(
  id: string,
  opts: { targetDayKey?: string; assignedEmployeeId?: string | null } = {},
): Promise<Result<{ id?: string }>> {
  const user = await requireScheduler();
  if (!user) return { error: "Not authorised" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shifts")
    .select(
      "event_id, assigned_employee_id, classification_id, start_at, end_at, break_minutes, location, report_to, notes",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) return { error: error.message };
  if (!data) return { error: "Shift not found" };

  // The copy is always a fresh draft (published_at / confirm_status / clock_status
  // / locked fall back to table defaults). Optionally re-home it to a new day/crew
  // so a Shift+drag drops a duplicate onto the target cell.
  const row = { ...data };
  if (opts.targetDayKey) {
    const { start, end } = moveIsoRangeToDay(
      data.start_at,
      data.end_at,
      opts.targetDayKey,
    );
    row.start_at = start;
    row.end_at = end;
  }
  if (opts.assignedEmployeeId !== undefined) {
    row.assigned_employee_id = opts.assignedEmployeeId;
  }

  const { data: ins, error: insErr } = await supabase
    .from("shifts")
    .insert({ ...row, created_by: user.id })
    .select("id")
    .single();
  if (insErr) return { error: insErr.message };
  revalidatePath("/admin/schedule");
  return { ok: true, id: ins.id };
}

type ConfirmRow = {
  start_at: string;
  end_at: string;
  location: string | null;
  report_to: string | null;
  notes: string | null;
  event: { name: string } | null;
  classification: { name: string } | null;
  employee: {
    id: string;
    profile: {
      full_name: string | null;
      preferred_name: string | null;
      email: string | null;
    } | null;
  } | null;
};

function buildCrewEmail(
  name: string,
  shifts: ConfirmRow[],
): { subject: string; text: string } {
  const lines = [
    `Hi ${name},`,
    "",
    "Here are your confirmed Kyron Events shifts:",
    "",
  ];
  for (const s of shifts) {
    const head = [
      `${formatAwstDate(s.start_at)} · ${formatAwstTime(s.start_at)}–${formatAwstTime(s.end_at)}`,
      s.event?.name ?? "Shift",
    ];
    if (s.classification?.name) head.push(s.classification.name);
    lines.push(`• ${head.join(" · ")}`);
    if (s.location) lines.push(`    Location: ${s.location}`);
    if (s.report_to) lines.push(`    Report to: ${s.report_to}`);
    if (s.notes) lines.push(`    Notes: ${s.notes}`);
  }
  lines.push(
    "",
    "Open the Assemble app to accept your shifts. Times are AWST.",
    "",
    "— Kyron Events",
  );
  return {
    subject: "Your Kyron Events shift confirmation",
    text: lines.join("\n"),
  };
}

/**
 * Email each assigned crew member a confirmation listing their published,
 * non-cancelled shifts (from the given shift ids), grouped per crew. Returns
 * per-recipient counts. Sending runs via Resend (RESEND_API_KEY env).
 */
export async function sendShiftConfirmations(
  ids: string[],
): Promise<Result<{ sent?: number; failed?: number; skipped?: number }>> {
  const user = await requireScheduler();
  if (!user) return { error: "Not authorised" };
  if (!ids.length) return { error: "No published shifts to send" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shifts")
    .select(
      "start_at, end_at, location, report_to, notes, " +
        "event:events!shifts_event_id_fkey(name), " +
        "classification:classifications!shifts_classification_id_fkey(name), " +
        "employee:employees!shifts_assigned_employee_id_fkey(id, profile:profiles(full_name, preferred_name, email))",
    )
    .in("id", ids)
    .not("assigned_employee_id", "is", null)
    .neq("confirm_status", "cancelled")
    .order("start_at");
  if (error) return { error: error.message };

  const rows = (data ?? []) as unknown as ConfirmRow[];
  const byEmployee = new Map<string, ConfirmRow[]>();
  for (const r of rows) {
    const key = r.employee?.id;
    if (!key) continue;
    if (!byEmployee.has(key)) byEmployee.set(key, []);
    byEmployee.get(key)!.push(r);
  }

  let sent = 0;
  let failed = 0;
  let skipped = 0;
  for (const list of Array.from(byEmployee.values())) {
    const profile = list[0].employee?.profile;
    const email = profile?.email;
    if (!email) {
      skipped++;
      continue;
    }
    const name = profile?.preferred_name || profile?.full_name || "there";
    const { subject, text } = buildCrewEmail(name, list);
    const res = await sendEmail({ to: email, subject, text });
    if (res.ok) sent++;
    else failed++;
  }

  return { ok: true, sent, failed, skipped };
}

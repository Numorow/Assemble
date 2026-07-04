// Hard-deletes an employee. Deleting the auth user cascades through profiles
// -> employees -> child rows (availability, documents, employee_skills,
// licences, chat membership, notifications, push subscriptions, role
// assignments). Runs under the service role.
//
// - Normal delete (super_admin or admin): refuses when the employee has any
//   shift / timesheet / clock history (ON DELETE NO ACTION FKs) — archive
//   instead.
// - Force delete (super_admin only, `force: true`): detaches that history +
//   all actor/created-by references via the detach_user_for_deletion RPC
//   (called with the caller's JWT so the lock-guard triggers permit it), then
//   removes the login. The operational + audit records survive, unlinked.
import { createClient } from "jsr:@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader = req.headers.get("Authorization") ?? "";

  // Identify the caller from their JWT.
  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
    error: userErr,
  } = await caller.auth.getUser();
  if (userErr || !user) return json({ error: "Not authenticated" }, 401);

  const admin = createClient(url, serviceKey);

  // Authorise: super_admin or admin (matches public.is_admin()).
  const { data: roleRows } = await admin
    .from("role_assignments")
    .select("role")
    .eq("user_id", user.id);
  const roles = (roleRows ?? []).map((r: { role: string }) => r.role);
  const isAdmin = roles.includes("super_admin") || roles.includes("admin");
  const isSuperAdmin = roles.includes("super_admin");
  if (!isAdmin) return json({ error: "Not authorised" }, 403);

  let employeeId: string | undefined;
  let force = false;
  try {
    const body = await req.json();
    employeeId = body.employeeId;
    force = body.force === true;
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }
  if (!employeeId) return json({ error: "employeeId is required" }, 400);

  const { data: emp, error: empErr } = await admin
    .from("employees")
    .select("id, profile_id")
    .eq("id", employeeId)
    .maybeSingle();
  if (empErr) return json({ error: empErr.message }, 400);
  if (!emp) return json({ error: "Employee not found" }, 404);

  // A super admin can't delete their own account.
  if (force && emp.profile_id === user.id)
    return json({ error: "You cannot delete your own account" }, 400);

  const [shiftsRes, timesheetsRes, clockRes] = await Promise.all([
    admin
      .from("shifts")
      .select("id", { count: "exact", head: true })
      .eq("assigned_employee_id", employeeId),
    admin
      .from("timesheets")
      .select("id", { count: "exact", head: true })
      .eq("employee_id", employeeId),
    admin
      .from("clock_entries")
      .select("id", { count: "exact", head: true })
      .eq("employee_id", employeeId),
  ]);
  const history =
    (shiftsRes.count ?? 0) + (timesheetsRes.count ?? 0) + (clockRes.count ?? 0);

  if (history > 0) {
    if (!force)
      return json(
        { error: "Employee has shift/timesheet/clock history — archive instead." },
        400,
      );
    if (!isSuperAdmin)
      return json(
        { error: "Only a super admin can permanently delete a user with history." },
        403,
      );
    // Detach history + actor references in the caller's (super admin) context
    // so guard_locked_shift / guard_locked_timesheet permit it.
    const { error: detachErr } = await caller.rpc("detach_user_for_deletion", {
      p_employee_id: employeeId,
    });
    if (detachErr) return json({ error: detachErr.message }, 400);
  }

  // Best-effort: remove the employee's uploaded files from the private
  // documents bucket (the DB rows cascade, but storage objects don't).
  try {
    const { data: files } = await admin.storage
      .from("documents")
      .list(employeeId);
    if (files && files.length) {
      await admin.storage
        .from("documents")
        .remove(files.map((f: { name: string }) => `${employeeId}/${f.name}`));
    }
  } catch {
    // non-fatal — orphaned files don't block the delete
  }

  if (emp.profile_id) {
    // Cascades to profiles -> employees -> child rows.
    const { error: delErr } = await admin.auth.admin.deleteUser(emp.profile_id);
    if (delErr) return json({ error: delErr.message }, 400);
  } else {
    const { error: delErr } = await admin
      .from("employees")
      .delete()
      .eq("id", employeeId);
    if (delErr) return json({ error: delErr.message }, 400);
  }

  return json({ ok: true });
});

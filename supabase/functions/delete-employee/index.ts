// Hard-deletes an employee (admin-only, guarded). Deleting the auth user
// cascades through profiles -> employees -> child rows (availability,
// documents, employee_skills, licences, chat membership, notifications,
// push subscriptions, role assignments). Refuses when the employee has any
// shift / timesheet / clock history — those have ON DELETE NO ACTION FKs and
// should be archived instead. Runs under the service role.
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

  // Authorise: super_admin or admin only (matches public.is_admin()).
  const { data: roleRows } = await admin
    .from("role_assignments")
    .select("role")
    .eq("user_id", user.id);
  const isAdmin = (roleRows ?? []).some(
    (r: { role: string }) => r.role === "super_admin" || r.role === "admin",
  );
  if (!isAdmin) return json({ error: "Not authorised" }, 403);

  let employeeId: string | undefined;
  try {
    ({ employeeId } = await req.json());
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

  // Defence in depth: never hard-delete crew with operational history.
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
  if (history > 0)
    return json(
      { error: "Employee has shift/timesheet/clock history — archive instead." },
      400,
    );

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

// Edge Function: invite-employee
// Creates an invited auth user (service role) and returns a server-side
// onboarding link. The caller MUST be an admin/super_admin.
//
// We deliberately use generateLink + the hashed_token to build a link that
// hits our own /auth/confirm route (verifyOtp, fully server-side) rather than
// relying on Supabase's default email/implicit-hash flow.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.47.10";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization") ?? "";

  // Identify + authorize the caller using their own JWT (RLS-scoped client).
  const caller = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
    error: userErr,
  } = await caller.auth.getUser();
  if (userErr || !user) return json({ error: "Unauthorized" }, 401);

  const { data: roles } = await caller
    .from("role_assignments")
    .select("role")
    .eq("user_id", user.id);
  const isAdmin = (roles ?? []).some(
    (r: { role: string }) => r.role === "admin" || r.role === "super_admin",
  );
  if (!isAdmin) return json({ error: "Forbidden — admin only" }, 403);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const email = String(body.email ?? "").trim();
  const fullName = String(body.fullName ?? "").trim();
  const mobile = body.mobile ? String(body.mobile) : null;
  const employmentType = body.employmentType
    ? String(body.employmentType)
    : null;
  const classificationId = body.classificationId
    ? String(body.classificationId)
    : null;
  const siteUrl = String(body.siteUrl ?? SUPABASE_URL).replace(/\/$/, "");
  if (!email || !fullName) {
    return json({ error: "email and fullName are required" }, 400);
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: linkData, error: linkErr } =
    await admin.auth.admin.generateLink({
      type: "invite",
      email,
      options: {
        data: { full_name: fullName },
        redirectTo: `${siteUrl}/auth/confirm`,
      },
    });
  if (linkErr || !linkData?.user) {
    const alreadyExists =
      linkErr?.code === "email_exists" ||
      /already been registered|already exists/i.test(linkErr?.message ?? "");
    return json(
      {
        error: alreadyExists
          ? "This email already has an Assemble account"
          : (linkErr?.message ?? "Failed to create invite"),
      },
      alreadyExists ? 409 : 400,
    );
  }

  const newUserId = linkData.user.id;
  const hashedToken = linkData.properties?.hashed_token;

  // The handle_new_user trigger created the profile + base role + company-chat
  // membership. Set mobile and create the HR employee row.
  if (mobile) {
    await admin.from("profiles").update({ mobile }).eq("id", newUserId);
  }
  const { error: empErr } = await admin.from("employees").upsert(
    {
      profile_id: newUserId,
      employment_type: employmentType,
      classification_id: classificationId,
      status: "onboarding",
    },
    { onConflict: "profile_id" },
  );
  if (empErr) return json({ error: empErr.message }, 400);

  const onboardingLink = hashedToken
    ? `${siteUrl}/auth/confirm?token_hash=${hashedToken}&type=invite`
    : (linkData.properties?.action_link ?? null);

  return json({ ok: true, userId: newUserId, onboardingLink });
});

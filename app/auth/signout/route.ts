import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    await supabase.from("audit_logs").insert({
      entity_type: "auth",
      action: "LOGOUT",
      actor_id: user.id,
    });
  }
  await supabase.auth.signOut();
  // 303 so the browser issues a GET to the login page.
  return NextResponse.redirect(new URL("/login", request.url), { status: 303 });
}

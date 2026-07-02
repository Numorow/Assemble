import { NextResponse } from "next/server";
import type { AuthError, EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * Handles invite / email-OTP confirmation links (token_hash + type).
 * On success the user has a session; we send them to /welcome to set a
 * password and finish onboarding.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = (searchParams.get("type") ?? "invite") as EmailOtpType;
  const next = searchParams.get("next") || "/welcome";

  function failureRedirect(error: AuthError) {
    const code =
      error.code === "otp_expired" || /expired|invalid|not found/i.test(error.message)
        ? "otp_expired"
        : "invite_failed";
    return NextResponse.redirect(`${origin}/login?error=${code}`);
  }

  if (tokenHash) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { error: logError } = await supabase.from("audit_logs").insert({
          entity_type: "auth",
          action: "INVITE_ACCEPTED",
          actor_id: user.id,
        });
        if (logError) {
          console.warn("Failed to record INVITE_ACCEPTED audit event:", logError.message);
        }
      }
      const sep = next.includes("?") ? "&" : "?";
      return NextResponse.redirect(`${origin}${next}${sep}flash=invited`);
    }
    return failureRedirect(error);
  }

  return NextResponse.redirect(`${origin}/login?error=invite_failed`);
}

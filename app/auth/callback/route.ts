import { NextResponse } from "next/server";
import type { AuthError, EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * Handles magic-link / email-OTP redirects. Supports both the PKCE `code`
 * flow and the `token_hash` + `type` flow, then forwards the user on.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next") || "/";

  const supabase = await createClient();

  async function logLoginSuccess() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { error } = await supabase.from("audit_logs").insert({
        entity_type: "auth",
        action: "LOGIN_SUCCESS",
        actor_id: user.id,
      });
      if (error) {
        console.warn("Failed to record LOGIN_SUCCESS audit event:", error.message);
      }
    }
  }

  function successRedirect() {
    // The reset-password page shows its own "password updated" confirmation
    // once the user actually sets a new password — a "signed in" flash here
    // would be premature and confusing.
    if (next.startsWith("/reset-password")) {
      return NextResponse.redirect(`${origin}${next}`);
    }
    const sep = next.includes("?") ? "&" : "?";
    return NextResponse.redirect(`${origin}${next}${sep}flash=signed_in`);
  }

  function failureRedirect(error: AuthError) {
    const code =
      error.code === "otp_expired" || /expired|invalid|not found/i.test(error.message)
        ? "otp_expired"
        : "auth_failed";
    return NextResponse.redirect(`${origin}/login?error=${code}`);
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      await logLoginSuccess();
      return successRedirect();
    }
    return failureRedirect(error);
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      await logLoginSuccess();
      return successRedirect();
    }
    return failureRedirect(error);
  }

  return NextResponse.redirect(`${origin}/login?error=auth_failed`);
}

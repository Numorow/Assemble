import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { MfaChallengeForm } from "@/components/admin/mfa/mfa-challenge-form";
import { Logo } from "@/components/brand/logo";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Set a new password" };

export default async function ResetPasswordPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Supabase requires an AAL2 session to change the password of an
  // MFA-enrolled account — the recovery link alone only proves email
  // ownership (AAL1). Ask for the authenticator code first so email
  // access can never bypass MFA.
  let needsMfa = false;
  if (user) {
    const [aalRes, factorsRes] = await Promise.all([
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      supabase.auth.mfa.listFactors(),
    ]);
    const mfaEnrolled = (factorsRes.data?.totp ?? []).some(
      (f) => f.status === "verified",
    );
    needsMfa = mfaEnrolled && aalRes.data?.currentLevel !== "aal2";
  }

  const heading = !user
    ? "Link expired"
    : needsMfa
      ? "Verify it's you"
      : "Set a new password";
  const sub = !user
    ? "This reset link is invalid or was already used. Request a new one to continue."
    : needsMfa
      ? "Your account is protected by two-factor authentication. Enter the code from your authenticator app to continue."
      : "Choose a new password for your Assemble account.";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-sidebar px-4 py-10">
      <div className="mb-8 flex flex-col items-center text-center">
        <Logo size="lg" />
      </div>

      <Card className="w-full max-w-sm">
        <CardHeader className="pb-2">
          <h2 className="text-lg font-semibold">{heading}</h2>
          <p className="text-sm text-muted-foreground">{sub}</p>
        </CardHeader>
        <CardContent>
          {!user ? (
            <Button asChild className="w-full">
              <a href="/forgot-password">Request a new link</a>
            </Button>
          ) : needsMfa ? (
            <MfaChallengeForm redirectTo={null} />
          ) : (
            <ResetPasswordForm />
          )}
        </CardContent>
      </Card>
    </main>
  );
}

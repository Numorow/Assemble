import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth";
import { requiresMfa } from "@/lib/constants/roles";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Logo } from "@/components/brand/logo";
import { MfaChallengeForm } from "@/components/admin/mfa/mfa-challenge-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Verify your identity" };

export default async function MfaChallengePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!requiresMfa(user.role)) redirect("/admin");
  if (!user.mfaEnrolled) redirect("/admin/mfa-enroll");
  if (user.aal === "aal2") redirect("/admin");

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-muted/40 px-4 py-10">
      <div className="mb-8 flex flex-col items-center text-center">
        <Logo size="lg" />
      </div>

      <Card className="w-full max-w-sm">
        <CardHeader className="pb-2">
          <h1 className="text-lg font-semibold">Verify your identity</h1>
          <p className="text-sm text-muted-foreground">
            Enter the code from your authenticator app to continue.
          </p>
        </CardHeader>
        <CardContent>
          <MfaChallengeForm />
        </CardContent>
      </Card>
    </main>
  );
}

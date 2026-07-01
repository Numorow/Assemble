import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth";
import { requiresMfa } from "@/lib/constants/roles";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Logo } from "@/components/brand/logo";
import { MfaEnrollForm } from "@/components/admin/mfa/mfa-enroll-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Set up two-factor authentication" };

export default async function MfaEnrollPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!requiresMfa(user.role)) redirect("/admin");
  if (user.mfaEnrolled) {
    redirect(user.aal === "aal2" ? "/admin" : "/admin/mfa-challenge");
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-muted/40 px-4 py-10">
      <div className="mb-8 flex flex-col items-center text-center">
        <Logo size="lg" />
      </div>

      <Card className="w-full max-w-sm">
        <CardHeader className="pb-2">
          <h1 className="text-lg font-semibold">Set up two-factor authentication</h1>
          <p className="text-sm text-muted-foreground">
            Your role requires an authenticator app for extra security. Scan
            the code below with an app like 1Password, Authy, or Google
            Authenticator.
          </p>
        </CardHeader>
        <CardContent>
          <MfaEnrollForm />
        </CardContent>
      </Card>
    </main>
  );
}

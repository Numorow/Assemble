import type { Metadata } from "next";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { Logo } from "@/components/brand/logo";
import { KyronLogo } from "@/components/brand/kyron-logo";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-sidebar px-4 py-10">
      <div className="mb-8 flex flex-col items-center text-center">
        <Logo size="lg" />
        <p className="mt-5 text-sm text-sidebar-foreground/85">
          Crew. Rosters. Timesheets. Payroll-ready.
        </p>
      </div>

      <Card className="w-full max-w-sm">
        <CardHeader className="pb-2">
          <h2 className="text-lg font-semibold">Reset your password</h2>
          <p className="text-sm text-muted-foreground">
            Enter your email and we&apos;ll send you a link to set a new password.
          </p>
        </CardHeader>
        <CardContent>
          <ForgotPasswordForm />
        </CardContent>
      </Card>

      <div className="mt-8 flex flex-col items-center gap-2">
        <KyronLogo tone="onDark" className="h-6 opacity-90" />
        <p className="text-xs text-sidebar-foreground/70">
          An internal tool by Kyron Events · Internal use only
        </p>
      </div>
    </main>
  );
}

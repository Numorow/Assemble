import { Suspense } from "react";
import type { Metadata } from "next";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LoginForm } from "@/components/auth/login-form";
import { Logo } from "@/components/brand/logo";
import { KyronLogo } from "@/components/brand/kyron-logo";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-muted/40 px-4 py-10">
      <div className="mb-8 flex flex-col items-center text-center">
        <Logo size="lg" />
        <h1 className="mt-4 font-display text-3xl font-bold tracking-wide text-primary">
          assemble
        </h1>
        <p className="text-sm text-muted-foreground">
          Crew. Rosters. Timesheets. Payroll-ready.
        </p>
      </div>

      <Card className="w-full max-w-sm">
        <CardHeader className="pb-2">
          <h2 className="text-lg font-semibold">Sign in</h2>
          <p className="text-sm text-muted-foreground">
            Use your Kyron crew account to continue.
          </p>
        </CardHeader>
        <CardContent>
          <Suspense
            fallback={
              <div className="space-y-4">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
              </div>
            }
          >
            <LoginForm />
          </Suspense>
        </CardContent>
      </Card>

      <div className="mt-8 flex flex-col items-center gap-2">
        <KyronLogo className="h-6 opacity-80" />
        <p className="text-xs text-muted-foreground">
          An internal tool by Kyron Events · Internal use only
        </p>
      </div>
    </main>
  );
}

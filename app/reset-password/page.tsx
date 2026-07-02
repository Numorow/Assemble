import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Logo } from "@/components/brand/logo";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Set a new password" };

export default async function ResetPasswordPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-sidebar px-4 py-10">
      <div className="mb-8 flex flex-col items-center text-center">
        <Logo size="lg" />
      </div>

      <Card className="w-full max-w-sm">
        <CardHeader className="pb-2">
          <h2 className="text-lg font-semibold">
            {user ? "Set a new password" : "Link expired"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {user
              ? "Choose a new password for your Assemble account."
              : "This reset link is invalid or was already used. Request a new one to continue."}
          </p>
        </CardHeader>
        <CardContent>
          {user ? (
            <ResetPasswordForm />
          ) : (
            <Button asChild className="w-full">
              <a href="/forgot-password">Request a new link</a>
            </Button>
          )}
        </CardContent>
      </Card>
    </main>
  );
}

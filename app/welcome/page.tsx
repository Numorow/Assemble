import { redirect } from "next/navigation";
import { getSessionUser, displayName } from "@/lib/auth";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { SetPasswordForm } from "@/components/auth/set-password-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Welcome" };

export default async function WelcomePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-muted/40 px-4 py-10">
      <div className="mb-8 flex flex-col items-center text-center">
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-primary text-2xl font-extrabold text-primary-foreground">
          A
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight">
          Welcome, {displayName(user)}
        </h1>
        <p className="text-sm text-muted-foreground">
          Set a password to finish setting up your Assemble account.
        </p>
      </div>

      <Card className="w-full max-w-sm">
        <CardHeader className="pb-2">
          <h2 className="text-lg font-semibold">Almost there</h2>
        </CardHeader>
        <CardContent>
          <SetPasswordForm />
        </CardContent>
      </Card>
    </main>
  );
}

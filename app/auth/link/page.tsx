"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand/logo";

/**
 * Corporate email scanners (Defender Safe Links, Google Workspace, Mimecast)
 * prefetch every link in an inbound email, which burns Supabase's single-use
 * verification token before the real recipient ever clicks. Supabase's own
 * guidance is to point emails at a page we control that requires a real
 * click before forwarding on — scanners fetch this page's HTML but don't
 * click buttons, so the token survives until an actual person does.
 *
 * Email templates link here with `token_hash`/`type`/`next` (not a nested
 * Supabase verify URL), so the "Continue" button below only ever targets our
 * own /auth/callback or /auth/confirm routes — no open-redirect surface.
 */
function ConfirmLink() {
  const params = useSearchParams();
  const tokenHash = params.get("token_hash") ?? "";
  const type = params.get("type") ?? "";
  const next = params.get("next") ?? "/";

  const valid = tokenHash.length > 0 && type.length > 0;
  const route = type === "invite" ? "/auth/confirm" : "/auth/callback";
  const target = `${route}?token_hash=${encodeURIComponent(tokenHash)}&type=${encodeURIComponent(type)}&next=${encodeURIComponent(next)}`;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-sidebar px-4 py-10">
      <div className="mb-8 flex flex-col items-center text-center">
        <Logo size="lg" />
      </div>

      <Card className="w-full max-w-sm">
        <CardHeader className="items-center pb-2 text-center">
          <ShieldCheck className="h-8 w-8 text-muted-foreground" />
          <h2 className="mt-2 text-lg font-semibold">Confirm it&apos;s you</h2>
          <p className="text-sm text-muted-foreground">
            {valid
              ? "For your security, click below to finish signing in to Assemble."
              : "This link is missing or invalid. Request a new one from the sign-in page."}
          </p>
        </CardHeader>
        <CardContent>
          <Button asChild className="w-full" variant={valid ? "default" : "outline"}>
            <a href={valid ? target : "/login"}>
              {valid ? "Continue to Assemble" : "Back to sign in"}
            </a>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}

export default function AuthLinkPage() {
  return (
    <Suspense fallback={null}>
      <ConfirmLink />
    </Suspense>
  );
}

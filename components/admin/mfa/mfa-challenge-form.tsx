"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function MfaChallengeForm({
  redirectTo = "/admin",
}: {
  /** Destination after a successful verify. Pass null to stay on the current
   *  page and refresh — used by /reset-password to reveal the password form
   *  once the session is elevated to AAL2. */
  redirectTo?: string | null;
} = {}) {
  const router = useRouter();
  const supabase = createClient();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    let cancelled = false;
    supabase.auth.mfa.listFactors().then(({ data, error }) => {
      if (cancelled) return;
      setLoading(false);
      const verified = data?.totp.find((f) => f.status === "verified");
      if (error || !verified) {
        toast.error(error?.message ?? "No authenticator found for this account");
        return;
      }
      setFactorId(verified.id);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!factorId || code.length !== 6) return;
    setVerifying(true);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    setVerifying(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (redirectTo) router.replace(redirectTo);
    router.refresh();
  }

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!factorId) {
    return (
      <p className="text-sm text-muted-foreground">
        We couldn&apos;t find an authenticator on this account. Contact a Super
        Admin for help.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="mfa-code">Code from your authenticator app</Label>
        <Input
          id="mfa-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="123456"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          required
          autoFocus
          disabled={verifying}
        />
      </div>
      <Button type="submit" className="w-full" disabled={verifying || code.length !== 6}>
        {verifying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Verify
      </Button>
    </form>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type EnrollData = { factorId: string; qrCode: string; secret: string };

export function MfaEnrollForm() {
  const router = useRouter();
  const supabase = createClient();
  const [enroll, setEnroll] = useState<EnrollData | null>(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function start() {
      // Clean up any stale unverified factor from a previous abandoned
      // attempt (closed tab, network error, etc.) — Supabase rejects a new
      // enrollment if one with the same (blank) friendly name already exists.
      // `listFactors()`'s `.totp` convenience array only ever contains
      // verified factors — unverified ones (e.g. from an abandoned attempt)
      // only show up in `.all`.
      const { data: factors } = await supabase.auth.mfa.listFactors();
      const stale = factors?.all.filter(
        (f) => f.factor_type === "totp" && f.status === "unverified",
      );
      for (const f of stale ?? []) {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      // A unique friendly name avoids a collision if this effect fires
      // twice in quick succession (e.g. React StrictMode in dev) — Supabase
      // rejects two factors sharing the same name for one user.
      return supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: `authenticator-${Date.now()}`,
      });
    }
    start().then(({ data, error }) => {
      if (cancelled) return;
      setLoading(false);
      if (error || !data) {
        toast.error(error?.message ?? "Couldn't start enrollment");
        return;
      }
      setEnroll({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!enroll || code.length !== 6) return;
    setVerifying(true);
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId: enroll.factorId,
      code,
    });
    setVerifying(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Two-factor authentication enabled");
    router.replace("/admin");
    router.refresh();
  }

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!enroll) {
    return (
      <p className="text-sm text-muted-foreground">
        Couldn&apos;t start enrollment. Refresh the page to try again.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex justify-center rounded-lg border bg-card p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={enroll.qrCode} alt="Scan with your authenticator app" className="h-40 w-40" />
      </div>
      <div className="space-y-1 text-center">
        <p className="text-xs text-muted-foreground">Can&apos;t scan? Enter this key manually:</p>
        <p className="break-all font-mono text-xs">{enroll.secret}</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="mfa-code">Enter the 6-digit code</Label>
        <Input
          id="mfa-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="123456"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          required
          disabled={verifying}
        />
      </div>

      <Button type="submit" className="w-full" disabled={verifying || code.length !== 6}>
        {verifying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Verify &amp; enable
      </Button>
    </form>
  );
}

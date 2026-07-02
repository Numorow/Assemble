"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const supabase = createClient();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        "/reset-password",
      )}`,
    });
    setLoading(false);
    // Rate limits fire before any account lookup, so surfacing them doesn't
    // enable enumeration — and pretending we sent an email that Supabase
    // refused leaves users waiting on mail that never comes.
    if (error && (error.status === 429 || error.code === "over_email_send_rate_limit")) {
      toast.error(
        "Too many reset attempts right now — please wait a while and try again.",
      );
      return;
    }
    // Any other outcome shows the same neutral message, whether or not the
    // email has an account — a differing response would let someone
    // enumerate accounts.
    setSent(true);
    toast.success("If that email has an Assemble account, we've sent a reset link.");
  }

  if (sent) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-sm text-muted-foreground">
          If <span className="font-medium text-foreground">{email.trim()}</span> has an
          Assemble account, a password reset link is on its way. It expires soon, so use
          it shortly after it arrives.
        </p>
        <Button asChild variant="outline" className="w-full">
          <a href="/login">Back to sign in</a>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@kyronevents.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          disabled={loading}
        />
      </div>
      <Button type="submit" className="w-full" disabled={loading || !email.trim()}>
        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Send reset link
      </Button>
    </form>
  );
}

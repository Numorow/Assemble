"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { useInstallPrompt } from "@/lib/pwa/use-install-prompt";
import { Button } from "@/components/ui/button";

const DISMISS_KEY = "assemble:install-dismissed";

/**
 * "Install Assemble" banner for the employee mobile app. Appears once the
 * browser fires `beforeinstallprompt` (captured in PWARegister) and the user
 * hasn't already installed or dismissed it.
 */
export function InstallPrompt() {
  const { deferred, installed, setDeferred } = useInstallPrompt();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    setDismissed(
      typeof window !== "undefined" &&
        window.localStorage.getItem(DISMISS_KEY) === "1",
    );
  }, []);

  if (installed || dismissed || !deferred) return null;

  const install = async () => {
    try {
      await deferred.prompt();
      await deferred.userChoice;
    } catch {
      /* user dismissed the native dialog */
    } finally {
      setDeferred(null);
    }
  };

  const later = () => {
    window.localStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
  };

  return (
    <div className="mx-3 mb-2 rounded-xl border bg-card p-3 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
          <Download className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-tight">Install Assemble</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Add Assemble to your phone to access your roster, clock in, and chat
            with the team faster.
          </p>
          <div className="mt-2.5 flex items-center gap-2">
            <Button size="sm" onClick={install} className="h-8">
              Install App
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={later}
              className="h-8 text-muted-foreground"
            >
              Maybe Later
            </Button>
          </div>
        </div>
        <button
          onClick={later}
          aria-label="Dismiss"
          className="text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

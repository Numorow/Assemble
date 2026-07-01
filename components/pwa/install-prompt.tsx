"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { useInstallPrompt } from "@/lib/pwa/use-install-prompt";
import { isIosSafari } from "@/lib/pwa/is-ios-safari";
import { Button } from "@/components/ui/button";

const DISMISS_KEY = "assemble:install-dismissed";

const COPY = {
  employee: {
    title: "Install Assemble",
    body: "Add Assemble to your phone to access your roster, clock in, and chat with the team faster.",
  },
  admin: {
    title: "Install Assemble",
    body: "Install Assemble as a desktop app for quicker access to scheduling, timesheets and payroll.",
  },
} as const;

/**
 * "Install Assemble" banner. Appears once the browser fires
 * `beforeinstallprompt` (captured in PWARegister) — this fires the same way
 * on desktop Chrome/Edge as it does on mobile Chrome, so `variant` only
 * changes the copy. On iOS Safari, which never fires that event, shows
 * manual "Add to Home Screen" instructions instead.
 */
export function InstallPrompt({
  variant = "employee",
}: {
  variant?: "employee" | "admin";
}) {
  const { deferred, installed, setDeferred } = useInstallPrompt();
  const [dismissed, setDismissed] = useState(true);
  const [showIosInstructions, setShowIosInstructions] = useState(false);

  useEffect(() => {
    setDismissed(
      typeof window !== "undefined" &&
        window.localStorage.getItem(DISMISS_KEY) === "1",
    );
    setShowIosInstructions(isIosSafari());
  }, []);

  if (installed || dismissed || (!deferred && !showIosInstructions)) return null;

  const copy = COPY[variant];

  const install = async () => {
    try {
      await deferred!.prompt();
      await deferred!.userChoice;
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
          {showIosInstructions && !deferred ? (
            <Share className="h-5 w-5" />
          ) : (
            <Download className="h-5 w-5" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-tight">{copy.title}</p>
          {showIosInstructions && !deferred ? (
            <p className="mt-0.5 text-xs text-muted-foreground">
              Tap <strong>Share</strong>{" "}
              <Share className="inline h-3 w-3 -translate-y-px" />, then{" "}
              <strong>&quot;Add to Home Screen&quot;</strong>.
            </p>
          ) : (
            <p className="mt-0.5 text-xs text-muted-foreground">{copy.body}</p>
          )}
          <div className="mt-2.5 flex items-center gap-2">
            {deferred && (
              <Button size="sm" onClick={install} className="h-8">
                Install App
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={later}
              className="h-8 text-muted-foreground"
            >
              {deferred ? "Maybe Later" : "Got it"}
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

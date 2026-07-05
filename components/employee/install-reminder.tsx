"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Smartphone } from "lucide-react";

/**
 * Onboarding nudge that points crew at the /install guide. Visually matches the
 * server-rendered ReminderLink on the employee home, but is a client component
 * so it can hide itself once Assemble is already running as an installed app
 * (standalone display mode) — no point nudging someone from inside the app.
 */
export function InstallReminder() {
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      // iOS Safari
      (window.navigator as unknown as { standalone?: boolean }).standalone;
    if (standalone) setInstalled(true);
  }, []);

  if (installed) return null;

  return (
    <Link
      href="/install"
      className="flex items-center gap-3 rounded-xl border border-dashed bg-muted/30 p-3 text-sm transition-colors hover:bg-muted/50"
    >
      <Smartphone className="h-4 w-4 text-muted-foreground" />
      <span className="flex-1">Install the app on your phone</span>
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </Link>
  );
}

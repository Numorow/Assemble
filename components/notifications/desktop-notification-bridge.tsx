"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { AppNotification } from "@/lib/queries/employee";
import { hrefFor } from "@/components/notifications/notification-bell";

declare global {
  interface Window {
    electronAPI?: {
      isElectron: true;
      showNotification: (title: string, body: string, url?: string) => void;
      onNavigate: (callback: (url: string) => void) => () => void;
    };
  }
}

/**
 * Bridges realtime notifications to native OS notifications when running
 * inside the Electron desktop shell and the window is hidden/unfocused.
 * No-op in the regular browser/PWA (`window.electronAPI` is undefined
 * there). Reuses NotificationBell's existing `items` feed rather than
 * opening a second realtime subscription.
 */
export function DesktopNotificationBridge({
  items,
  surface,
}: {
  items: AppNotification[];
  surface: "employee" | "admin";
}) {
  const router = useRouter();
  const seenIds = useRef<Set<string>>(new Set(items.map((n) => n.id)));
  const isFirstRun = useRef(true);

  useEffect(() => {
    const api = window.electronAPI;
    if (!api) return;
    return api.onNavigate((url) => router.push(url));
  }, [router]);

  useEffect(() => {
    const api = window.electronAPI;
    if (!api) return;
    // Skip the server-seeded initial snapshot — only notify for items that
    // arrive after mount via the live realtime feed.
    if (isFirstRun.current) {
      isFirstRun.current = false;
      return;
    }
    if (!(document.hidden || !document.hasFocus())) return;

    for (const n of items) {
      if (seenIds.current.has(n.id)) continue;
      seenIds.current.add(n.id);
      api.showNotification(n.title ?? "Assemble", n.body ?? "", hrefFor(n, surface));
    }
  }, [items, surface]);

  return null;
}

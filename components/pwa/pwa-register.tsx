"use client";

import { useEffect } from "react";
import {
  useInstallPrompt,
  type BeforeInstallPromptEvent,
} from "@/lib/pwa/use-install-prompt";

/**
 * Registers the service worker and captures the install prompt event so the
 * employee app can surface a custom "Install Assemble" banner.
 * Renders nothing.
 */
export function PWARegister() {
  const { setDeferred, setInstalled } = useInstallPrompt();

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      const register = () =>
        navigator.serviceWorker.register("/sw.js").catch(() => {
          /* ignore registration failures (e.g. dev / unsupported) */
        });
      if (document.readyState === "complete") register();
      else window.addEventListener("load", register, { once: true });
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstalled(true);

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    if (
      window.matchMedia?.("(display-mode: standalone)").matches ||
      // iOS Safari
      (window.navigator as unknown as { standalone?: boolean }).standalone
    ) {
      setInstalled(true);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [setDeferred, setInstalled]);

  return null;
}

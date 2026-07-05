"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, Download, MoreVertical, Plus, Share, Smartphone } from "lucide-react";
import { useInstallPrompt } from "@/lib/pwa/use-install-prompt";
import { isIosSafari } from "@/lib/pwa/is-ios-safari";
import { Button } from "@/components/ui/button";

type Platform = "ios-safari" | "ios-other" | "android" | "desktop";

const INSTALL_URL = "kyronassemble.app/install";

/**
 * Best-effort platform detection for the install landing page. Mirrors the
 * UA logic in {@link isIosSafari} and is only used to pick which set of
 * install instructions to show — never a security boundary.
 */
function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    // iPadOS 13+ reports as "Macintosh" but is touch-capable
    (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  if (isIos) return isIosSafari() ? "ios-safari" : "ios-other";
  if (/Android/.test(ua)) return "android";
  return "desktop";
}

/**
 * The public "add Assemble to your phone" guide. Reads the install state
 * captured app-wide by <PWARegister> (deferred prompt + standalone flag) and
 * shows the right path for whatever device opened the link:
 *
 *  1. already installed  → "you're all set" + open button
 *  2. Chromium w/ prompt → one-tap native install button
 *  3. Chromium, no prompt→ manual "Add to Home screen" steps
 *  4. iOS Safari         → Share → Add to Home Screen steps
 *  5. iOS, not Safari    → "open in Safari" + copy-link (iOS can't install elsewhere)
 *  6. desktop            → QR code to continue on a phone
 */
export function InstallGuide() {
  const { deferred, installed, setDeferred } = useInstallPrompt();
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [copied, setCopied] = useState(false);

  // Detect after mount — navigator/window aren't available during SSR and
  // detecting during render would cause a hydration mismatch.
  useEffect(() => {
    setPlatform(detectPlatform());
  }, []);

  const install = async () => {
    if (!deferred) return;
    try {
      await deferred.prompt();
      await deferred.userChoice;
    } catch {
      /* user dismissed the native dialog */
    } finally {
      setDeferred(null);
    }
  };

  const copyLink = async () => {
    const url = window.location.href;
    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      // Async Clipboard API is often blocked in iOS in-app browsers — fall
      // back to the legacy selection + execCommand path.
      try {
        const ta = document.createElement("textarea");
        ta.value = url;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    // Either way the URL is shown on screen, so the user can copy it manually.
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // First paint (and SSR): neutral placeholder, no layout shift.
  if (platform === null) {
    return (
      <div className="flex items-center gap-3 py-2 text-sm text-muted-foreground">
        <Smartphone className="h-5 w-5 shrink-0" />
        Preparing your install instructions…
      </div>
    );
  }

  // 1 — already installed / running standalone
  if (installed) {
    return (
      <div>
        <Lead icon={<Check className="h-5 w-5" />} title="You're all set">
          Assemble is installed on this device.
        </Lead>
        <Button asChild size="lg" className="w-full">
          <Link href="/app">Open Assemble</Link>
        </Button>
      </div>
    );
  }

  // 4 — iOS Safari: manual Add to Home Screen
  if (platform === "ios-safari") {
    return (
      <div>
        <Lead icon={<Share className="h-5 w-5" />} title="Add Assemble to your Home Screen">
          Three taps in Safari and you&apos;re done.
        </Lead>
        <Steps
          items={[
            <>
              Tap the <strong>Share</strong> button{" "}
              <Share className="inline h-4 w-4 -translate-y-px" /> in Safari&apos;s toolbar.
            </>,
            <>
              Scroll down and tap <strong>Add to Home Screen</strong>{" "}
              <Plus className="inline h-4 w-4 -translate-y-px" />.
            </>,
            <>
              Tap <strong>Add</strong> — the Assemble icon appears on your Home Screen.
            </>,
          ]}
        />
      </div>
    );
  }

  // 5 — iOS but not Safari (in-app browser / Chrome iOS): can't install here
  if (platform === "ios-other") {
    return (
      <div>
        <Lead icon={<Share className="h-5 w-5" />} title="Open this page in Safari">
          On iPhone and iPad, adding an app to your Home Screen only works in Safari. Copy this
          link, open Safari, and paste it in.
        </Lead>
        <Button onClick={copyLink} size="lg" variant="outline" className="w-full">
          {copied ? (
            <>
              <Check className="h-4 w-4" /> Link copied
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" /> Copy link
            </>
          )}
        </Button>
        <p className="mt-3 select-all text-center text-sm font-medium text-foreground">
          {INSTALL_URL}
        </p>
      </div>
    );
  }

  // 2 — Chromium (Android / desktop) with a captured install prompt
  if (deferred) {
    return (
      <div>
        <Lead icon={<Download className="h-5 w-5" />} title="Install Assemble">
          One tap to add it to your device — no app store needed.
        </Lead>
        <Button onClick={install} size="lg" className="w-full">
          <Download className="h-4 w-4" /> Install app
        </Button>
        <p className="mt-3 text-xs text-muted-foreground">
          Nothing happens? Use your browser menu → <strong>Add to Home screen</strong>.
        </p>
      </div>
    );
  }

  // 3 — Android without a prompt (dismissed earlier / non-Chrome)
  if (platform === "android") {
    return (
      <div>
        <Lead icon={<Smartphone className="h-5 w-5" />} title="Add Assemble to your Home Screen">
          A few taps in your browser and you&apos;re done.
        </Lead>
        <Steps
          items={[
            <>
              Tap the menu{" "}
              <MoreVertical className="inline h-4 w-4 -translate-y-px" /> in your browser&apos;s
              toolbar.
            </>,
            <>
              Tap <strong>Add to Home screen</strong> (or <strong>Install app</strong>).
            </>,
            <>Confirm — the Assemble icon appears on your Home Screen.</>,
          ]}
        />
        <p className="mt-4 text-xs text-muted-foreground">
          Works best in Chrome. If you opened this from another app, tap the menu and choose
          &ldquo;Open in Chrome&rdquo; first.
        </p>
      </div>
    );
  }

  // 6 — desktop: hand off to a phone via QR
  return (
    <div className="text-center">
      <Lead
        icon={<Smartphone className="h-5 w-5" />}
        title="Scan to install on your phone"
        align="center"
      >
        Assemble is built for your phone. Point your camera at the code below.
      </Lead>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/install-qr.svg"
        alt="QR code linking to kyronassemble.app/install"
        width={176}
        height={176}
        className="mx-auto h-44 w-44 rounded-lg bg-white p-2 shadow-sm"
      />
      <p className="mt-3 text-sm font-medium text-foreground">{INSTALL_URL}</p>
      <p className="mt-4 border-t pt-4 text-xs text-muted-foreground">
        On a computer? In Chrome or Edge, click the install icon in the address bar to add
        Assemble as a desktop app.
      </p>
    </div>
  );
}

/* ── presentational helpers ─────────────────────────────────────────────── */

function Lead({
  icon,
  title,
  align = "start",
  children,
}: {
  icon: React.ReactNode;
  title: string;
  align?: "start" | "center";
  children?: React.ReactNode;
}) {
  return (
    <div
      className={
        align === "center"
          ? "mb-4 flex flex-col items-center gap-3 text-center"
          : "mb-4 flex items-start gap-3"
      }
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
        {icon}
      </span>
      <div className="min-w-0">
        <h2 className="text-base font-semibold leading-tight text-foreground">{title}</h2>
        {children && <p className="mt-1 text-sm text-muted-foreground">{children}</p>}
      </div>
    </div>
  );
}

function Steps({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="space-y-3">
      {items.map((node, i) => (
        <li key={i} className="flex gap-3">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            {i + 1}
          </span>
          <span className="pt-0.5 text-sm text-foreground">{node}</span>
        </li>
      ))}
    </ol>
  );
}

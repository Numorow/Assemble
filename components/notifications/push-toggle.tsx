"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  savePushSubscription,
  deletePushSubscription,
} from "@/lib/actions/push";

// The VAPID public key is served by the send-push edge function (single source
// of truth — it self-provisions the keypair), so the browser fetches it at
// subscribe time rather than depending on a build-time env var.
async function fetchVapidPublicKey(): Promise<string> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) throw new Error("Push isn't configured");
  const res = await fetch(`${base}/functions/v1/send-push`);
  if (!res.ok) throw new Error("Couldn't load the push key");
  const { publicKey } = (await res.json()) as { publicKey?: string };
  if (!publicKey) throw new Error("Push key unavailable");
  return publicKey;
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const buffer = new ArrayBuffer(raw.length);
  const arr = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

type State = "loading" | "unsupported" | "ready" | "enabled" | "denied";

export function PushToggle() {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supported =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;
    if (!supported) {
      setState("unsupported");
      return;
    }
    if (Notification.permission === "denied") {
      setState("denied");
      return;
    }
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setState(sub ? "enabled" : "ready"))
      .catch(() => setState("ready"));
  }, []);

  const enable = async () => {
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "ready");
        return;
      }
      const publicKey = await fetchVapidPublicKey();
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
      });
      const json = sub.toJSON() as {
        endpoint?: string;
        keys?: { p256dh?: string; auth?: string };
      };
      const res = await savePushSubscription({
        endpoint: json.endpoint!,
        p256dh: json.keys?.p256dh ?? "",
        auth: json.keys?.auth ?? "",
        userAgent: navigator.userAgent,
      });
      if (res.error) throw new Error(res.error);
      setState("enabled");
      toast.success("Push notifications enabled");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't enable notifications");
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await deletePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("ready");
      toast.success("Push notifications turned off");
    } catch {
      toast.error("Couldn't turn off notifications");
    } finally {
      setBusy(false);
    }
  };

  if (state === "loading") return null;

  if (state === "unsupported")
    return (
      <p className="text-sm text-muted-foreground">
        Push notifications aren&apos;t supported on this device. On iPhone, install
        Assemble to your home screen first, then enable them here.
      </p>
    );

  if (state === "denied")
    return (
      <p className="text-sm text-muted-foreground">
        Notifications are blocked. Enable them for Assemble in your browser or
        phone settings, then come back.
      </p>
    );

  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">
        {state === "enabled"
          ? "You'll get a push when shifts are offered, changed, or messages arrive."
          : "Get shift offers and messages on your lock screen."}
      </p>
      {state === "enabled" ? (
        <Button variant="outline" size="sm" disabled={busy} onClick={disable}>
          <BellOff className="mr-1.5 h-4 w-4" /> Off
        </Button>
      ) : (
        <Button size="sm" disabled={busy} onClick={enable}>
          <Bell className="mr-1.5 h-4 w-4" /> Enable
        </Button>
      )}
    </div>
  );
}

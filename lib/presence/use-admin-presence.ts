"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type PresenceUser = { user_id: string; name: string; avatar_url: string | null };

const TOPIC = "presence:admins";

/**
 * Joins the shared "presence:admins" Realtime Presence channel and tracks
 * `self` on it. Mirrors the connection lifecycle in
 * components/chat/use-room-messages.ts (setAuth -> subscribe -> cleanup),
 * swapping Broadcast for Presence. Returns who else is currently online.
 */
export function useAdminPresence(self: PresenceUser) {
  const [online, setOnline] = useState<Map<string, PresenceUser>>(new Map());
  const supabaseRef = useRef(createClient());

  useEffect(() => {
    const supabase = supabaseRef.current;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.access_token) await supabase.realtime.setAuth(session.access_token);
      if (cancelled) return;

      channel = supabase.channel(TOPIC, {
        config: { presence: { key: self.user_id }, private: true },
      });

      channel
        .on("presence", { event: "sync" }, () => {
          const state = channel!.presenceState<PresenceUser>();
          const next = new Map<string, PresenceUser>();
          for (const key of Object.keys(state)) {
            const entry = state[key][0];
            if (entry) next.set(key, entry as unknown as PresenceUser);
          }
          setOnline(next);
        })
        .subscribe(async (status) => {
          if (status === "SUBSCRIBED" && !cancelled) {
            await channel!.track(self);
          }
        });
    })();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [self.user_id]);

  return online;
}

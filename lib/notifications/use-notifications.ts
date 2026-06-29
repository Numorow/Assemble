"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { AppNotification } from "@/lib/queries/employee";

/**
 * Live notification feed for the signed-in user.
 *
 * notifications is the one table in the `supabase_realtime` publication, so we
 * subscribe with postgres_changes (RLS notifications_select gates rows to the
 * recipient). setAuth pushes the access token so that RLS applies on the
 * realtime connection. Seeded from a server-fetched snapshot.
 */
export function useNotifications(
  userId: string,
  initial: AppNotification[],
  initialUnread: number,
) {
  const [items, setItems] = useState<AppNotification[]>(initial);
  const [unread, setUnread] = useState(initialUnread);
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

      channel = supabase
        .channel(`notifications:${userId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `recipient_id=eq.${userId}`,
          },
          (payload) => {
            const row = payload.new as AppNotification;
            setItems((prev) =>
              prev.some((n) => n.id === row.id) ? prev : [row, ...prev].slice(0, 30),
            );
            if (!row.read_at) setUnread((u) => u + 1);
          },
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "notifications",
            filter: `recipient_id=eq.${userId}`,
          },
          (payload) => {
            const row = payload.new as AppNotification;
            setItems((prev) => prev.map((n) => (n.id === row.id ? row : n)));
          },
        )
        .subscribe();
    })();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [userId]);

  /** Optimistically mark everything read (server action persists it). */
  const markAllReadLocal = () => {
    const now = new Date().toISOString();
    setItems((prev) => prev.map((n) => (n.read_at ? n : { ...n, read_at: now })));
    setUnread(0);
  };

  return { items, unread, markAllReadLocal };
}

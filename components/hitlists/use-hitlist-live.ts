"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

export type HitlistLiveEvent = {
  op: "INSERT" | "UPDATE" | "DELETE";
  table: "hitlist_tasks" | "hitlist_task_photos";
  record: Record<string, unknown> | null;
  old: Record<string, unknown> | null;
};

/**
 * Live updates for one list. Backend: triggers broadcast_hitlist_change emit
 * on the private topic `hitlist:<id>` (event name = INSERT | UPDATE | DELETE)
 * via realtime.broadcast_changes; RLS on realtime.messages authorises receipt
 * with can_access_hitlist. Same lifecycle as components/chat/use-room-messages.
 * `onEvent` gets each change; `onSubscribed` fires once the stream is live so
 * the caller can catch up on anything that landed before it.
 */
export function useHitlistLive(
  hitlistId: string,
  onEvent: (e: HitlistLiveEvent) => void,
  onSubscribed: () => void,
) {
  const supabaseRef = useRef(createClient());
  const onEventRef = useRef(onEvent);
  const onSubscribedRef = useRef(onSubscribed);
  onEventRef.current = onEvent;
  onSubscribedRef.current = onSubscribed;

  useEffect(() => {
    const supabase = supabaseRef.current;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.access_token) {
        await supabase.realtime.setAuth(session.access_token);
      }
      if (cancelled) return;

      channel = supabase
        .channel(`hitlist:${hitlistId}`, { config: { private: true } })
        .on(
          "broadcast",
          { event: "*" },
          (payload: {
            event?: string;
            payload?: {
              operation?: string;
              table?: string;
              record?: Record<string, unknown> | null;
              old_record?: Record<string, unknown> | null;
            };
          }) => {
            const p = payload.payload;
            const op = (p?.operation ?? payload.event) as HitlistLiveEvent["op"];
            const table = p?.table as HitlistLiveEvent["table"];
            if (!op || !table) return;
            onEventRef.current({
              op,
              table,
              record: p?.record ?? null,
              old: p?.old_record ?? null,
            });
          },
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED" && !cancelled) onSubscribedRef.current();
        });
    })();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [hitlistId]);
}

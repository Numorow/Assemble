"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { MESSAGE_SELECT, type ChatMessage } from "@/lib/queries/chat-shared";

const byCreated = (a: ChatMessage, b: ChatMessage) =>
  a.created_at.localeCompare(b.created_at);

/**
 * Subscribes to a chat room's realtime Broadcast stream.
 *
 * Backend: trigger `broadcast_chat_message` emits on topic `room:<id>`, event
 * `new_message`, via realtime.broadcast_changes. We listen on a PRIVATE channel
 * (RLS `is_room_member` authorises receipt) after pushing the access token with
 * setAuth. On SUBSCRIBED we run a catch-up fetch to close the gap between the
 * server snapshot and the live stream. Incoming rows are re-fetched with the
 * sender profile (falling back to the broadcast row if that fetch fails) and
 * de-duplicated by id.
 */
export function useRoomMessages(roomId: string, initial: ChatMessage[]) {
  const [messages, setMessages] = useState<ChatMessage[]>(initial);
  const supabaseRef = useRef(createClient());

  // Reset when switching rooms.
  useEffect(() => {
    setMessages(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  useEffect(() => {
    const supabase = supabaseRef.current;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    const upsert = (msg: ChatMessage) =>
      setMessages((prev) =>
        prev.some((m) => m.id === msg.id) ? prev : [...prev, msg].sort(byCreated),
      );

    // Reconcile anything that landed between the SSR snapshot and subscribe.
    const catchUp = async () => {
      const { data, error } = await supabase
        .from("chat_messages")
        .select(MESSAGE_SELECT)
        .eq("room_id", roomId)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(80);
      if (error || !data) return;
      const rows = (data as unknown as ChatMessage[]).reverse();
      setMessages((prev) => {
        const have = new Set(prev.map((m) => m.id));
        const extra = rows.filter((m) => !have.has(m.id));
        return extra.length ? [...prev, ...extra].sort(byCreated) : prev;
      });
    };

    (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.access_token) {
        await supabase.realtime.setAuth(session.access_token);
      }
      if (cancelled) return;

      channel = supabase
        .channel(`room:${roomId}`, { config: { private: true } })
        .on(
          "broadcast",
          { event: "new_message" },
          async (payload: { payload?: { record?: Record<string, unknown> } }) => {
            const rec = payload.payload?.record as
              | {
                  id?: string;
                  room_id?: string;
                  sender_id?: string | null;
                  body?: string | null;
                  is_announcement?: boolean;
                  created_at?: string;
                  deleted_at?: string | null;
                }
              | undefined;
            if (!rec?.id || rec.room_id !== roomId) return;

            if (rec.deleted_at) {
              setMessages((prev) => prev.filter((m) => m.id !== rec.id));
              return;
            }

            const { data, error } = await supabase
              .from("chat_messages")
              .select(MESSAGE_SELECT)
              .eq("id", rec.id)
              .is("deleted_at", null)
              .maybeSingle();

            if (data) {
              upsert(data as unknown as ChatMessage);
            } else if (error && rec.created_at) {
              // Transient refetch failure — fall back to the broadcast row so
              // the message isn't lost (sender profile fills in on next load).
              upsert({
                id: rec.id,
                room_id: roomId,
                sender_id: rec.sender_id ?? null,
                body: rec.body ?? null,
                is_announcement: Boolean(rec.is_announcement),
                created_at: rec.created_at,
                sender: null,
              });
            }
          },
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED" && !cancelled) void catchUp();
        });
    })();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [roomId]);

  return { messages, setMessages };
}

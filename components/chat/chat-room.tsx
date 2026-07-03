"use client";

import { useEffect, useRef } from "react";
import { useRoomMessages } from "./use-room-messages";
import { MessageItem } from "./message-item";
import { Composer } from "./composer";
import { markRoomRead } from "@/lib/actions/chat";
import type { ChatMessage } from "@/lib/queries/chat";

export function ChatRoom({
  roomId,
  initialMessages,
  canPost = true,
  agentInRoom = false,
  agentProfileId = null,
}: {
  roomId: string;
  initialMessages: ChatMessage[];
  canPost?: boolean;
  /** Kyro is a member here — enables @kyro autocomplete in the composer. */
  agentInRoom?: boolean;
  /** Kyro's profile id — its messages get the gold AI badge. */
  agentProfileId?: string | null;
}) {
  const { messages } = useRoomMessages(roomId, initialMessages);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    void markRoomRead(roomId);
  }, [roomId]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            No messages yet. Say hello 👋
          </div>
        ) : (
          messages.map((m, i) => (
            <MessageItem
              key={m.id}
              message={m}
              prev={messages[i - 1]}
              agentProfileId={agentProfileId}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>
      {canPost && <Composer roomId={roomId} agentInRoom={agentInRoom} />}
    </div>
  );
}

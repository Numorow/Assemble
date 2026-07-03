"use client";

import { useState, useTransition } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { sendMessage } from "@/lib/actions/chat";
import { Button } from "@/components/ui/button";

export function Composer({ roomId }: { roomId: string }) {
  const [text, setText] = useState("");
  const [pending, start] = useTransition();

  function submit() {
    const body = text.trim();
    if (!body || pending) return;
    setText("");
    start(async () => {
      const res = await sendMessage(roomId, body);
      if (res.error) {
        toast.error(res.error);
        setText(body);
        return;
      }
      // Summon Kyro: fire-and-forget — the route re-verifies membership and
      // settings server-side, and the reply arrives through realtime like any
      // other message. keepalive lets it survive an immediate tab close.
      if (/@kyro(n)?\b/i.test(body)) {
        void fetch("/api/agent/mention", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roomId }),
          keepalive: true,
        }).catch(() => {});
      }
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex items-end gap-2 border-t bg-background p-3"
    >
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder="Message…"
        rows={1}
        className="max-h-32 min-h-9 flex-1 resize-none rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      />
      <Button type="submit" size="icon" disabled={pending || !text.trim()}>
        <Send className="h-4 w-4" />
        <span className="sr-only">Send</span>
      </Button>
    </form>
  );
}

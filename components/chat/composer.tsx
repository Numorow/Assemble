"use client";

import { useState, useTransition } from "react";
import { Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { sendMessage } from "@/lib/actions/chat";
import { Button } from "@/components/ui/button";

/** A trailing partial @kyro mention ("@", "@k", … "@kyro"). */
const PARTIAL_MENTION = /(^|\s)@(k(y(r(o)?)?)?)?$/i;

export function Composer({
  roomId,
  agentInRoom = false,
}: {
  roomId: string;
  /** Kyro is a member of this room — offer @kyro autocomplete. */
  agentInRoom?: boolean;
}) {
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const showMentionHint = agentInRoom && PARTIAL_MENTION.test(text);

  function completeMention() {
    setText((t) => t.replace(PARTIAL_MENTION, "$1@kyro "));
  }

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
      className="relative flex items-end gap-2 border-t bg-background p-3"
    >
      {showMentionHint && (
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault(); // keep textarea focus
            completeMention();
          }}
          className="absolute bottom-full left-3 mb-1.5 flex items-center gap-1.5 rounded-lg border bg-popover px-2.5 py-1.5 text-xs shadow-md hover:bg-primary/10"
        >
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          <span className="font-semibold">Kyro</span>
          <span className="text-muted-foreground">@kyro · ask the assistant</span>
          <kbd className="ml-1 rounded border bg-muted px-1 text-[10px] text-muted-foreground">
            Tab
          </kbd>
        </button>
      )}
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (showMentionHint && (e.key === "Tab" || e.key === "Enter")) {
            e.preventDefault();
            completeMention();
            return;
          }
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

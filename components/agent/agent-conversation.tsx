"use client";

import { useEffect, useRef } from "react";
import { RotateCcw, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/agent/markdown";
import { ToolChip } from "@/components/agent/tool-chip";
import { ApprovalCard } from "@/components/agent/approval-card";
import type { AgentStatus, AgentUiMessage } from "@/components/agent/use-agent-chat";

const SUGGESTIONS = [
  "What's on this week?",
  "Any unfilled shifts coming up?",
  "Paste an RFQ and I'll break it down",
  "Draft a quote for a new job",
];

export function AgentConversation({
  messages,
  status,
  error,
  onSuggestion,
  onRetry,
  onDecide,
  variant = "panel",
}: {
  messages: AgentUiMessage[];
  status: AgentStatus;
  error: string | null;
  onSuggestion: (text: string) => void;
  onRetry: () => void;
  onDecide: (approvalId: string, approve: boolean) => void;
  variant?: "panel" | "page";
}) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Follow the stream unless the user has scrolled up to read.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    if (nearBottom) bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, status]);

  return (
    <div
      ref={scrollerRef}
      className={cn(
        "flex-1 space-y-3 overflow-y-auto px-3 py-3",
        variant === "page" && "px-0",
      )}
    >
      {messages.length === 0 && (
        <div className="flex h-full flex-col items-center justify-center gap-4 py-8 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15">
            <Sparkles className="h-5 w-5 text-foreground" />
          </div>
          <div>
            <p className="text-sm font-semibold">Hey, I&apos;m Kyro.</p>
            <p className="mx-auto mt-1 max-w-[26ch] text-xs text-muted-foreground">
              Paste an RFQ, email chain or client text — or ask me to run the
              schedule. I act with your permissions.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-1.5 px-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onSuggestion(s)}
                className="rounded-full border bg-background px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/10 hover:text-foreground"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {messages.map((m, i) =>
        m.kind === "user" ? (
          <div key={i} className="flex justify-end">
            <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-3 py-2 text-sm text-primary-foreground">
              <p className="whitespace-pre-wrap">{m.text}</p>
              {m.attachments.length > 0 && (
                <p className="mt-1 text-xs opacity-80">
                  📎 {m.attachments.join(", ")}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div key={i} className="flex justify-start">
            <div className="max-w-[92%] space-y-2">
              {m.segments.map((seg, si) =>
                seg.kind === "text" ? (
                  seg.text.trim() ? (
                    <div
                      key={si}
                      className="rounded-2xl rounded-bl-md border bg-background px-3 py-2 shadow-sm"
                    >
                      <Markdown text={seg.text} />
                    </div>
                  ) : null
                ) : seg.kind === "tool" ? (
                  <div key={si}>
                    <ToolChip chip={seg.chip} />
                  </div>
                ) : (
                  <ApprovalCard
                    key={si}
                    approval={seg.approval}
                    disabled={status !== "idle"}
                    onDecide={onDecide}
                  />
                ),
              )}
            </div>
          </div>
        ),
      )}

      {status === "streaming" &&
        messages[messages.length - 1]?.kind === "user" && (
          <div className="flex items-center gap-1.5 pl-1 text-xs text-muted-foreground">
            <span className="inline-flex h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
            Kyro is thinking…
          </div>
        )}

      {error && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <span className="min-w-0 break-words">{error}</span>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 shrink-0 px-2 text-destructive hover:bg-destructive/15"
            onClick={onRetry}
          >
            <RotateCcw className="h-3 w-3" />
            Retry
          </Button>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}

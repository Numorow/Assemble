"use client";

import Link from "next/link";
import { Maximize2, SquarePen, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { AgentConversation } from "@/components/agent/agent-conversation";
import { AgentComposer } from "@/components/agent/agent-composer";
import type {
  AgentStatus,
  AgentUiMessage,
  PendingFile,
} from "@/components/agent/use-agent-chat";

export function AgentPanel({
  open,
  pinned,
  messages,
  status,
  error,
  onSend,
  onStop,
  onRetry,
  onDecide,
  onNewConversation,
  onClose,
}: {
  open: boolean;
  pinned: boolean;
  messages: AgentUiMessage[];
  status: AgentStatus;
  error: string | null;
  onSend: (text: string, files: PendingFile[]) => void;
  onStop: () => void;
  onRetry: () => void;
  onDecide: (approvalId: string, approve: boolean) => void;
  onNewConversation: () => void;
  onClose: () => void;
}) {
  const statusText =
    status === "uploading"
      ? "Uploading…"
      : status === "streaming"
        ? "Working…"
        : "Online";

  return (
    <div
      role="dialog"
      aria-label="Kyro assistant"
      aria-hidden={!open}
      className={cn(
        "absolute bottom-full right-0 mb-3 flex h-[min(560px,calc(100vh-9rem))] w-[min(400px,calc(100vw-2.5rem))] origin-bottom-right flex-col overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-2xl ring-1 ring-black/5 transition-all duration-200",
        open
          ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
          : "pointer-events-none translate-y-2 scale-95 opacity-0",
      )}
    >
      <div className="flex items-center gap-2 border-b bg-gradient-to-r from-primary/15 via-primary/5 to-transparent px-3 py-2.5">
        <span className="relative flex h-2.5 w-2.5">
          <span
            className={cn(
              "absolute inline-flex h-full w-full rounded-full bg-primary opacity-75",
              status !== "idle" && "animate-ping",
            )}
          />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-sm font-bold tracking-tight">Kyro</p>
          <p className="text-[11px] text-muted-foreground">{statusText}</p>
        </div>
        <Button
          size="icon"
          variant="ghost"
          className="h-7 w-7 text-muted-foreground"
          onClick={onNewConversation}
          disabled={status !== "idle"}
          title="New conversation"
        >
          <SquarePen className="h-3.5 w-3.5" />
          <span className="sr-only">New conversation</span>
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className="h-7 w-7 text-muted-foreground"
          asChild
          title="Open full page"
        >
          <Link href="/admin/agent">
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="sr-only">Open full page</span>
          </Link>
        </Button>
        {pinned && (
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7 text-muted-foreground"
            onClick={onClose}
            title="Close"
          >
            <X className="h-3.5 w-3.5" />
            <span className="sr-only">Close</span>
          </Button>
        )}
      </div>

      <AgentConversation
        messages={messages}
        status={status}
        error={error}
        onSuggestion={(s) => onSend(s, [])}
        onRetry={onRetry}
        onDecide={onDecide}
      />

      <AgentComposer status={status} onSend={onSend} onStop={onStop} />
    </div>
  );
}

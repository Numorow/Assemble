"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { AgentCharacter } from "@/components/agent/agent-character";
import { AgentPanel } from "@/components/agent/agent-panel";
import { useAgentChat, type PendingFile } from "@/components/agent/use-agent-chat";

/**
 * Kyro's floating home: bottom-right of every admin page. Hover peeks the
 * panel (150 ms intent), click pins it, Escape / outside-click closes.
 * The chat hook lives HERE (not in the panel) so closing the popover never
 * kills a running task — the character keeps "working" while collapsed.
 */
export function AgentWidget({
  userId,
  characterEnabled,
}: {
  userId: string;
  characterEnabled: boolean;
}) {
  const chat = useAgentChat(userId);
  const [openState, setOpenState] = useState<"closed" | "hover" | "pinned">(
    "closed",
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const open = openState !== "closed";

  const clearTimers = () => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
  };

  const handleEnter = useCallback(() => {
    clearTimers();
    hoverTimer.current = setTimeout(() => {
      setOpenState((s) => (s === "closed" ? "hover" : s));
    }, 150);
  }, []);

  const handleLeave = useCallback(() => {
    clearTimers();
    leaveTimer.current = setTimeout(() => {
      setOpenState((s) => (s === "hover" ? "closed" : s));
    }, 350);
  }, []);

  // Escape closes; outside-click unpins.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenState("closed");
    };
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpenState("closed");
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  useEffect(() => clearTimers, []);

  const handleSend = useCallback(
    (text: string, files: PendingFile[]) => {
      setOpenState("pinned"); // sending is engagement — don't vanish on mouse-out
      void chat.send(text, files);
    },
    [chat],
  );

  return (
    <div
      ref={rootRef}
      className="fixed bottom-6 right-6 z-50 pb-safe"
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
    >
      <AgentPanel
        open={open}
        pinned={openState === "pinned"}
        messages={chat.messages}
        status={chat.status}
        error={chat.error}
        onSend={handleSend}
        onStop={chat.stop}
        onRetry={chat.retry}
        onDecide={(id, approve) => void chat.decide(id, approve)}
        onNewConversation={chat.newConversation}
        onClose={() => setOpenState("closed")}
      />

      <button
        type="button"
        aria-label={open ? "Kyro (open)" : "Open Kyro"}
        aria-expanded={open}
        onClick={() =>
          setOpenState((s) => (s === "pinned" ? "closed" : "pinned"))
        }
        className={cn(
          "block rounded-full outline-none transition-transform duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          "hover:scale-105 active:scale-95",
        )}
      >
        {characterEnabled ? (
          <span className="block h-14 w-14">
            <AgentCharacter state={chat.characterState} />
          </span>
        ) : (
          <span
            className={cn(
              "flex h-[52px] w-[52px] items-center justify-center rounded-full border border-black/10 bg-primary shadow-lg",
              chat.characterState === "working" && "animate-pulse",
            )}
          >
            <Sparkles className="h-5 w-5 text-primary-foreground" />
          </span>
        )}
      </button>
    </div>
  );
}

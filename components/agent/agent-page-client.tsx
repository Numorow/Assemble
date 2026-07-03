"use client";

import { AgentCharacter } from "@/components/agent/agent-character";
import { AgentConversation } from "@/components/agent/agent-conversation";
import { AgentComposer } from "@/components/agent/agent-composer";
import {
  useAgentChat,
  type AgentUiMessage,
} from "@/components/agent/use-agent-chat";

/** The /admin/agent main pane — same machinery as the panel, roomier layout. */
export function AgentPageClient({
  userId,
  conversationId,
  initialMessages,
}: {
  userId: string;
  conversationId: string | null;
  initialMessages: AgentUiMessage[];
}) {
  const chat = useAgentChat(userId, {
    conversationId,
    messages: initialMessages,
  });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b px-4 py-3">
        <span className="block h-9 w-9">
          <AgentCharacter state={chat.characterState} />
        </span>
        <div className="leading-tight">
          <p className="text-sm font-bold">Kyro</p>
          <p className="text-xs text-muted-foreground">
            {chat.status === "idle" ? "Online" : chat.status === "uploading" ? "Uploading…" : "Working…"}
          </p>
        </div>
      </div>
      <AgentConversation
        messages={chat.messages}
        status={chat.status}
        error={chat.error}
        onSuggestion={(s) => void chat.send(s, [])}
        onRetry={chat.retry}
        onDecide={(id, approve) => void chat.decide(id, approve)}
        variant="panel"
      />
      <AgentComposer
        status={chat.status}
        onSend={(text, files) => void chat.send(text, files)}
        onStop={chat.stop}
      />
    </div>
  );
}

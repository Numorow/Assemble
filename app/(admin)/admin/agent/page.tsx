import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getAgentSettings } from "@/lib/agent/settings";
import {
  listConversations,
  getConversation,
} from "@/lib/agent/conversations";
import { replayConversation } from "@/lib/agent/replay";
import { ConversationList } from "@/components/agent/conversation-list";
import { AgentPageClient } from "@/components/agent/agent-page-client";
import type { AgentUiMessage } from "@/components/agent/use-agent-chat";

export const metadata = { title: "Kyro" };
export const dynamic = "force-dynamic";

export default async function AgentPage({
  searchParams,
}: {
  searchParams: { c?: string };
}) {
  const user = await getSessionUser();
  if (!user || !user.roles.some((r) => r === "super_admin" || r === "admin")) {
    redirect("/admin");
  }
  const settings = await getAgentSettings();
  if (!settings.enabled) redirect("/admin/settings");

  const conversations = await listConversations();

  let selectedId: string | null = null;
  let initialMessages: AgentUiMessage[] = [];
  if (searchParams.c) {
    const conversation = await getConversation(searchParams.c);
    if (conversation) {
      selectedId = conversation.id;
      initialMessages = await replayConversation(conversation.id);
    }
  }

  return (
    <div className="flex h-[calc(100vh-8.5rem)] min-h-0 gap-4">
      <aside className="hidden w-64 shrink-0 rounded-lg border bg-background p-2 md:block">
        <ConversationList conversations={conversations} selectedId={selectedId} />
      </aside>
      <div className="min-h-0 flex-1 overflow-hidden rounded-lg border bg-background">
        <AgentPageClient
          key={selectedId ?? "new"}
          userId={user.id}
          conversationId={selectedId}
          initialMessages={initialMessages}
        />
      </div>
    </div>
  );
}

import type Anthropic from "@anthropic-ai/sdk";
import { getSessionUser, displayName } from "@/lib/auth";
import { requiresMfa } from "@/lib/constants/roles";
import { getAgentSettings } from "@/lib/agent/settings";
import {
  createConversation,
  getConversation,
  loadConversationMessages,
  appendMessages,
} from "@/lib/agent/conversations";
import {
  loadAttachmentBlocks,
  MAX_ATTACHMENTS,
  type AttachmentRef,
} from "@/lib/agent/attachments";
import { SYSTEM_PROMPT, buildContextBlock } from "@/lib/agent/system-prompt";
import { TOOL_DEFS } from "@/lib/agent/tools/defs";
import { runAgentLoop } from "@/lib/agent/run";
import { agentEventStream } from "@/lib/agent/stream";
import { awstDayKey, formatAwstDate } from "@/lib/time/awst";

// Streaming tool-use loops regularly outlive the default budget. NOTE: /api/*
// is NOT gated by middleware auth — this route enforces its own checks below.
export const runtime = "nodejs";
export const maxDuration = 300;

type ChatBody = {
  conversationId?: string;
  message?: string;
  attachments?: AttachmentRef[];
};

const PANEL_ROLES = new Set(["super_admin", "admin"]);

export async function POST(req: Request): Promise<Response> {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Not signed in" }, { status: 401 });
  }
  if (!user.roles.some((r) => PANEL_ROLES.has(r))) {
    return Response.json({ error: "Kyro is admin-only" }, { status: 403 });
  }
  // Both panel roles are MFA-required; hold streaming to the same bar as /admin.
  if (requiresMfa(user.role) && user.aal !== "aal2") {
    return Response.json({ error: "MFA required" }, { status: 403 });
  }
  const settings = await getAgentSettings();
  if (!settings.enabled) {
    return Response.json(
      { error: "Kyro is disabled in Settings" },
      { status: 403 },
    );
  }

  let body: ChatBody;
  try {
    body = (await req.json()) as ChatBody;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const message = (body.message ?? "").trim();
  const attachments = body.attachments ?? [];
  if (!message && !attachments.length) {
    return Response.json({ error: "Message is empty" }, { status: 400 });
  }
  if (message.length > 8000) {
    return Response.json({ error: "Message too long (8000 chars)" }, { status: 400 });
  }
  if (attachments.length > MAX_ATTACHMENTS) {
    return Response.json(
      { error: `Too many attachments (max ${MAX_ATTACHMENTS})` },
      { status: 400 },
    );
  }

  // Resolve the conversation before streaming so failures are plain JSON.
  let conversationId: string;
  let history: Anthropic.MessageParam[] = [];
  if (body.conversationId) {
    const existing = await getConversation(body.conversationId);
    if (!existing) {
      return Response.json({ error: "Conversation not found" }, { status: 404 });
    }
    conversationId = existing.id;
    history = await loadConversationMessages(conversationId);
  } else {
    const created = await createConversation(user.id, message || "Attachment");
    if (!created) {
      return Response.json({ error: "Couldn't start a conversation" }, { status: 500 });
    }
    conversationId = created;
  }

  let attachmentBlocks: Anthropic.ContentBlockParam[];
  try {
    attachmentBlocks = await loadAttachmentBlocks(user.id, attachments);
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Attachment error" },
      { status: 400 },
    );
  }

  const nowIso = new Date().toISOString();
  const context = buildContextBlock({
    todayLine: `${formatAwstDate(nowIso)} ${awstDayKey(nowIso).slice(0, 4)} (${awstDayKey(nowIso)}, AWST)`,
    adminName: displayName(user),
  });
  // Documents/images first, then the prompt, then volatile context last —
  // nothing volatile may live in the (cached) system prompt.
  const userContent: Anthropic.ContentBlockParam[] = [
    ...attachmentBlocks,
    { type: "text", text: message || "(see attached file)" },
    { type: "text", text: context },
  ];
  const userMessage: Anthropic.MessageParam = { role: "user", content: userContent };

  const stream = agentEventStream(async (emit) => {
    emit({ type: "conversation", id: conversationId });
    const produced: Anthropic.MessageParam[] = [];
    try {
      await runAgentLoop({
        system: SYSTEM_PROMPT,
        tools: TOOL_DEFS,
        messages: [...history, userMessage],
        ctx: { user, scope: { kind: "panel" }, conversationId },
        emit,
        outMessages: produced,
      });
    } finally {
      // Persist whatever completed — even when a later iteration failed or
      // the client aborted — so the conversation replays cleanly.
      await appendMessages(conversationId, [userMessage, ...produced]);
    }
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}

import "server-only";
import { loadConversationMessages } from "@/lib/agent/conversations";
import { TOOL_LABELS } from "@/lib/agent/tools/defs";
import type {
  AgentUiMessage,
  AssistantSegment,
} from "@/components/agent/use-agent-chat";

type AnyBlock = {
  type: string;
  text?: string;
  id?: string;
  name?: string;
  tool_use_id?: string;
  is_error?: boolean;
};

/**
 * Converts a stored conversation (verbatim Anthropic content blocks) back
 * into the panel's renderable message shape. Thinking blocks and the
 * volatile <context> block are dropped; tool_use blocks become chips whose
 * status comes from the matching tool_result in the following user turn.
 */
export async function replayConversation(
  conversationId: string,
): Promise<AgentUiMessage[]> {
  const raw = await loadConversationMessages(conversationId);

  // First pass: resolve every tool_result's is_error by tool_use_id.
  const resultOk = new Map<string, boolean>();
  for (const msg of raw) {
    if (msg.role !== "user" || !Array.isArray(msg.content)) continue;
    for (const block of msg.content as AnyBlock[]) {
      if (block.type === "tool_result" && block.tool_use_id) {
        resultOk.set(block.tool_use_id, !block.is_error);
      }
    }
  }

  const out: AgentUiMessage[] = [];
  for (const msg of raw) {
    if (typeof msg.content === "string") {
      if (msg.role === "user") {
        out.push({ kind: "user", text: msg.content, attachments: [] });
      } else if (msg.content.trim()) {
        out.push({
          kind: "assistant",
          segments: [{ kind: "text", text: msg.content }],
        });
      }
      continue;
    }

    const blocks = msg.content as AnyBlock[];
    if (msg.role === "user") {
      // Tool-result turns are loop plumbing, not something the human said.
      if (blocks.some((b) => b.type === "tool_result")) continue;
      const texts = blocks
        .filter((b) => b.type === "text" && b.text)
        .map((b) => b.text!)
        .filter((t) => !t.startsWith("<context>"));
      const attachments = blocks.filter(
        (b) => b.type === "document" || b.type === "image",
      ).length;
      out.push({
        kind: "user",
        text: texts.join("\n\n").replace(/^\(see attached file\)$/, "").trim(),
        attachments: attachments
          ? Array.from({ length: attachments }, (_, i) => `attachment ${i + 1}`)
          : [],
      });
      continue;
    }

    // assistant turn
    const segments: AssistantSegment[] = [];
    for (const block of blocks) {
      if (block.type === "text" && block.text?.trim()) {
        const tail = segments[segments.length - 1];
        if (tail && tail.kind === "text") {
          tail.text += `\n\n${block.text}`;
        } else {
          segments.push({ kind: "text", text: block.text });
        }
      } else if (block.type === "tool_use" && block.id && block.name) {
        const ok = resultOk.get(block.id);
        segments.push({
          kind: "tool",
          chip: {
            id: block.id,
            name: block.name,
            label: TOOL_LABELS[block.name]?.running ?? block.name,
            status: ok === false ? "error" : "ok",
            summary:
              ok === false
                ? "Failed"
                : (TOOL_LABELS[block.name]?.done ?? block.name),
          },
        });
      }
      // thinking / redacted_thinking blocks are intentionally not rendered
    }
    if (segments.length) {
      // Merge consecutive assistant rows (loop iterations) into one bubble group.
      const prev = out[out.length - 1];
      if (prev?.kind === "assistant") prev.segments.push(...segments);
      else out.push({ kind: "assistant", segments });
    }
  }
  return out;
}

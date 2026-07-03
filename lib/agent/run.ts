import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import {
  anthropic,
  AGENT_MODEL,
  AGENT_MAX_TOKENS,
  AGENT_MAX_ITERATIONS,
} from "@/lib/agent/client";
import { executeTool, type ToolCtx } from "@/lib/agent/tools/exec";
import { TOOL_LABELS } from "@/lib/agent/tools/defs";
import type { EmitEvent } from "@/lib/agent/stream";

export type RunResult = {
  finalText: string;
  stopReason: string | null;
};

/**
 * The manual streaming tool-use loop (claude-opus-4-8):
 * - adaptive thinking on, no temperature/top_p (this model 400s on them)
 * - assistant content blocks are echoed back VERBATIM (thinking included)
 * - all tool_use blocks of a turn answer in ONE user message
 * - pause_turn continues transparently
 *
 * Every message the loop produces (assistant turns + tool_result user turns)
 * is pushed onto `outMessages` as it completes, so the caller can persist
 * partial progress even if a later iteration throws.
 */
export async function runAgentLoop(opts: {
  system: string;
  tools: Anthropic.Tool[];
  messages: Anthropic.MessageParam[];
  ctx: ToolCtx;
  emit: EmitEvent;
  outMessages: Anthropic.MessageParam[];
  maxIterations?: number;
}): Promise<RunResult> {
  const { system, tools, ctx, emit, outMessages } = opts;
  const maxIterations = opts.maxIterations ?? AGENT_MAX_ITERATIONS;
  const messages: Anthropic.MessageParam[] = [...opts.messages];

  let finalText = "";
  let stopReason: string | null = null;
  const usage = { input: 0, output: 0, cacheRead: 0 };

  emit({ type: "turn_start" });

  for (let iteration = 0; iteration < maxIterations; iteration++) {
    const stream = anthropic().messages.stream({
      model: AGENT_MODEL,
      max_tokens: AGENT_MAX_TOKENS,
      thinking: { type: "adaptive" },
      system: [
        {
          type: "text",
          text: system,
          cache_control: { type: "ephemeral" },
        },
      ],
      tools,
      messages,
    });

    // Track block types by index so stop events can be attributed.
    const blockTypes = new Map<number, string>();
    let sawTextThisIteration = false;

    for await (const event of stream) {
      if (event.type === "content_block_start") {
        blockTypes.set(event.index, event.content_block.type);
        if (event.content_block.type === "thinking") {
          emit({ type: "thinking", state: "start" });
        } else if (event.content_block.type === "tool_use") {
          const name = event.content_block.name;
          emit({
            type: "tool_start",
            id: event.content_block.id,
            name,
            label: TOOL_LABELS[name]?.running ?? `Running ${name}…`,
          });
        }
      } else if (event.type === "content_block_delta") {
        if (event.delta.type === "text_delta") {
          sawTextThisIteration = true;
          finalText += event.delta.text;
          emit({ type: "text_delta", text: event.delta.text });
        }
      } else if (event.type === "content_block_stop") {
        if (blockTypes.get(event.index) === "thinking") {
          emit({ type: "thinking", state: "end" });
        }
      }
    }

    const message = await stream.finalMessage();
    usage.input += message.usage.input_tokens;
    usage.output += message.usage.output_tokens;
    usage.cacheRead += message.usage.cache_read_input_tokens ?? 0;

    // Echo the assistant content verbatim — modified/dropped thinking blocks
    // are rejected by the API on the next request.
    const assistantMsg: Anthropic.MessageParam = {
      role: "assistant",
      content: message.content as unknown as Anthropic.ContentBlockParam[],
    };
    messages.push(assistantMsg);
    outMessages.push(assistantMsg);

    if (message.stop_reason === "tool_use") {
      const toolUses = message.content.filter(
        (b): b is Anthropic.ToolUseBlock => b.type === "tool_use",
      );
      const results: Anthropic.ToolResultBlockParam[] = [];
      for (const tu of toolUses) {
        const outcome = await executeTool(tu.name, tu.input, ctx, tu.id);
        if (outcome.approval) {
          // Parked as a Confirm/Cancel card — the panel swaps the chip for it.
          emit({ type: "approval_request", ...outcome.approval });
        } else {
          emit({
            type: "tool_result",
            id: tu.id,
            name: tu.name,
            ok: !outcome.isError,
            summary: outcome.isError
              ? outcome.summary
              : (TOOL_LABELS[tu.name]?.done ?? outcome.summary),
          });
        }
        results.push({
          type: "tool_result",
          tool_use_id: tu.id,
          content: outcome.content,
          ...(outcome.isError ? { is_error: true } : {}),
        });
      }
      const resultMsg: Anthropic.MessageParam = { role: "user", content: results };
      messages.push(resultMsg);
      outMessages.push(resultMsg);
      // Visual separation: any text streamed before these tools belongs to a
      // finished segment; the next iteration streams fresh text.
      if (sawTextThisIteration) finalText += "\n";
      continue;
    }

    if (message.stop_reason === "pause_turn") {
      continue; // long turn checkpoint — resend with content appended
    }

    stopReason = message.stop_reason;
    break;
  }

  if (stopReason === null) stopReason = "max_iterations";
  emit({ type: "turn_end", stopReason, usage });
  return { finalText: finalText.trim(), stopReason };
}

// NDJSON wire protocol between /api/agent/chat and the Kyro panel.
// One JSON object per line; unknown types must be ignored by the client so
// the protocol can grow without breaking older tabs.

export type AgentStreamEvent =
  | { type: "conversation"; id: string }
  | { type: "turn_start" }
  | { type: "thinking"; state: "start" | "end" }
  | { type: "text_delta"; text: string }
  | { type: "tool_start"; id: string; name: string; label: string }
  | { type: "tool_result"; id: string; name: string; ok: boolean; summary: string }
  | {
      type: "approval_request";
      approvalId: string;
      toolUseId: string;
      name: string;
      input: unknown;
    }
  | {
      type: "turn_end";
      stopReason: string | null;
      usage: { input: number; output: number; cacheRead: number };
    }
  | { type: "error"; message: string }
  | { type: "done" };

export type EmitEvent = (event: AgentStreamEvent) => void;

/**
 * Runs `work` with an emitter that serialises events as NDJSON lines onto a
 * ReadableStream. Always terminates the stream with a `done` event; failures
 * inside `work` surface as an `error` event rather than a broken stream.
 */
export function agentEventStream(
  work: (emit: EmitEvent) => Promise<void>,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const emit: EmitEvent = (event) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        } catch {
          closed = true; // client went away — keep running so work can persist
        }
      };
      try {
        await work(emit);
      } catch (e) {
        emit({
          type: "error",
          message: e instanceof Error ? e.message : "Something went wrong",
        });
      } finally {
        emit({ type: "done" });
        if (!closed) {
          try {
            controller.close();
          } catch {
            // already closed by the client
          }
        }
      }
    },
  });
}

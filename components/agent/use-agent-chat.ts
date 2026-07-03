"use client";

import { useCallback, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { AgentStreamEvent } from "@/lib/agent/stream";
import type { CharacterState } from "@/components/agent/agent-character";
import type { ToolChipData } from "@/components/agent/tool-chip";

export type AssistantSegment =
  | { kind: "text"; text: string }
  | { kind: "tool"; chip: ToolChipData };

export type AgentUiMessage =
  | { kind: "user"; text: string; attachments: string[] }
  | { kind: "assistant"; segments: AssistantSegment[] };

export type AgentStatus = "idle" | "uploading" | "streaming";

export type PendingFile = { file: File; id: string };

const ACCEPTED_TYPES: Record<string, string> = {
  "application/pdf": "application/pdf",
  "image/png": "image/png",
  "image/jpeg": "image/jpeg",
  "image/webp": "image/webp",
  "image/gif": "image/gif",
};

function mediaTypeFor(file: File): string {
  if (ACCEPTED_TYPES[file.type]) return ACCEPTED_TYPES[file.type];
  return "text/plain"; // .eml/.txt/unknown → inlined as text server-side
}

/**
 * Client state machine for one Kyro conversation: uploads attachments to the
 * agent-attachments bucket, POSTs to /api/agent/chat, and folds the NDJSON
 * event stream into renderable messages + a character mood.
 */
export function useAgentChat(
  userId: string,
  initial?: { conversationId: string | null; messages: AgentUiMessage[] },
) {
  const [messages, setMessages] = useState<AgentUiMessage[]>(
    initial?.messages ?? [],
  );
  const [status, setStatus] = useState<AgentStatus>("idle");
  const [characterState, setCharacterState] = useState<CharacterState>("idle");
  const [error, setError] = useState<string | null>(null);
  const conversationIdRef = useRef<string | null>(initial?.conversationId ?? null);
  const abortRef = useRef<AbortController | null>(null);
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSentRef = useRef<{ text: string; files: PendingFile[] } | null>(null);

  const applyEvent = useCallback((event: AgentStreamEvent) => {
    switch (event.type) {
      case "conversation":
        conversationIdRef.current = event.id;
        break;
      case "turn_start":
      case "thinking":
        setCharacterState("thinking");
        break;
      case "text_delta":
        setMessages((prev) => {
          const next = [...prev];
          const lastIdx = next.length - 1;
          const last = next[lastIdx];
          if (!last || last.kind !== "assistant") {
            next.push({ kind: "assistant", segments: [{ kind: "text", text: event.text }] });
            return next;
          }
          const segments = [...last.segments];
          const tail = segments[segments.length - 1];
          if (tail && tail.kind === "text") {
            segments[segments.length - 1] = { kind: "text", text: tail.text + event.text };
          } else {
            segments.push({ kind: "text", text: event.text });
          }
          next[lastIdx] = { kind: "assistant", segments };
          return next;
        });
        break;
      case "tool_start":
        setCharacterState("working");
        setMessages((prev) => {
          const next = [...prev];
          const chip: ToolChipData = {
            id: event.id,
            name: event.name,
            label: event.label,
            status: "running",
          };
          const lastIdx = next.length - 1;
          const last = next[lastIdx];
          if (!last || last.kind !== "assistant") {
            next.push({ kind: "assistant", segments: [{ kind: "tool", chip }] });
          } else {
            next[lastIdx] = {
              kind: "assistant",
              segments: [...last.segments, { kind: "tool", chip }],
            };
          }
          return next;
        });
        break;
      case "tool_result":
        setMessages((prev) =>
          prev.map((m) => {
            if (m.kind !== "assistant") return m;
            return {
              ...m,
              segments: m.segments.map((s) =>
                s.kind === "tool" && s.chip.id === event.id
                  ? {
                      kind: "tool",
                      chip: {
                        ...s.chip,
                        status: event.ok ? "ok" : "error",
                        summary: event.summary,
                      },
                    }
                  : s,
              ),
            };
          }),
        );
        break;
      case "error":
        setError(event.message);
        break;
      case "turn_end":
      case "done":
        break;
    }
  }, []);

  const send = useCallback(
    async (text: string, files: PendingFile[] = []) => {
      if (status !== "idle") return;
      setError(null);
      lastSentRef.current = { text, files };
      if (successTimer.current) clearTimeout(successTimer.current);

      setMessages((prev) => [
        ...prev,
        { kind: "user", text, attachments: files.map((f) => f.file.name) },
      ]);

      try {
        // 1. Upload attachments straight to storage (dodges request limits).
        let attachments: { path: string; name: string; mediaType: string }[] = [];
        if (files.length) {
          setStatus("uploading");
          setCharacterState("working");
          const supabase = createClient();
          attachments = await Promise.all(
            files.map(async ({ file, id }) => {
              const safeName = file.name.replace(/[^\w.\- ]+/g, "_").slice(-80);
              const path = `${userId}/${id}-${safeName}`;
              const { error: upErr } = await supabase.storage
                .from("agent-attachments")
                .upload(path, file, { contentType: file.type || "text/plain" });
              if (upErr) throw new Error(`Upload failed for ${file.name}: ${upErr.message}`);
              return { path, name: file.name, mediaType: mediaTypeFor(file) };
            }),
          );
        }

        // 2. Stream the turn.
        setStatus("streaming");
        setCharacterState("thinking");
        const controller = new AbortController();
        abortRef.current = controller;
        const res = await fetch("/api/agent/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: conversationIdRef.current ?? undefined,
            message: text,
            attachments,
          }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error ?? `Kyro is unavailable (${res.status})`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let nl: number;
          while ((nl = buffer.indexOf("\n")) >= 0) {
            const line = buffer.slice(0, nl).trim();
            buffer = buffer.slice(nl + 1);
            if (!line) continue;
            try {
              applyEvent(JSON.parse(line) as AgentStreamEvent);
            } catch {
              // ignore malformed/unknown lines — forward compatibility
            }
          }
        }

        setCharacterState("success");
        successTimer.current = setTimeout(() => setCharacterState("idle"), 1400);
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          setError(e instanceof Error ? e.message : "Something went wrong");
        }
        setCharacterState("idle");
      } finally {
        abortRef.current = null;
        setStatus("idle");
      }
    },
    [applyEvent, status, userId],
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const retry = useCallback(() => {
    const last = lastSentRef.current;
    if (!last || status !== "idle") return;
    // Drop the failed exchange tail so the retry doesn't double-render.
    setMessages((prev) => {
      const idx = prev
        .map((m, mi) => ({ m, mi }))
        .filter(({ m }) => m.kind === "user")
        .pop()?.mi;
      return idx === undefined ? prev : prev.slice(0, idx);
    });
    void send(last.text, last.files);
  }, [send, status]);

  const newConversation = useCallback(() => {
    if (status !== "idle") return;
    conversationIdRef.current = null;
    lastSentRef.current = null;
    setMessages([]);
    setError(null);
    setCharacterState("idle");
  }, [status]);

  return {
    messages,
    status,
    characterState,
    error,
    busy: status !== "idle",
    conversationId: conversationIdRef,
    send,
    stop,
    retry,
    newConversation,
  };
}

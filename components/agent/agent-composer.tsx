"use client";

import { useRef, useState } from "react";
import { Paperclip, Send, Square, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { AgentStatus, PendingFile } from "@/components/agent/use-agent-chat";

const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.gif,.eml,.txt";
const MAX_FILES = 3;
const MAX_TOTAL_BYTES = 10 * 1024 * 1024;

export function AgentComposer({
  status,
  onSend,
  onStop,
}: {
  status: AgentStatus;
  onSend: (text: string, files: PendingFile[]) => void;
  onStop: () => void;
}) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<PendingFile[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const busy = status !== "idle";

  function addFiles(list: FileList | null) {
    if (!list) return;
    const incoming = Array.from(list).map((file) => ({
      file,
      id: crypto.randomUUID(),
    }));
    const next = [...files, ...incoming].slice(0, MAX_FILES);
    const total = next.reduce((s, f) => s + f.file.size, 0);
    if (total > MAX_TOTAL_BYTES) {
      toast.error("Attachments are limited to 10 MB total");
      return;
    }
    if (files.length + incoming.length > MAX_FILES) {
      toast.error(`Up to ${MAX_FILES} files per message`);
    }
    setFiles(next);
  }

  function submit() {
    const body = text.trim();
    if ((!body && !files.length) || busy) return;
    setText("");
    setFiles([]);
    onSend(body, files);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="border-t bg-background/80 p-2.5"
    >
      {files.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {files.map((f) => (
            <span
              key={f.id}
              className="inline-flex items-center gap-1 rounded-full border bg-muted/60 px-2 py-0.5 text-xs"
            >
              <Paperclip className="h-3 w-3" />
              <span className="max-w-[140px] truncate">{f.file.name}</span>
              <button
                type="button"
                onClick={() => setFiles((prev) => prev.filter((x) => x.id !== f.id))}
                className="text-muted-foreground hover:text-foreground"
                aria-label={`Remove ${f.file.name}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex items-end gap-1.5">
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPT}
          multiple
          hidden
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="h-9 w-9 shrink-0 text-muted-foreground"
          disabled={busy || files.length >= MAX_FILES}
          onClick={() => fileInputRef.current?.click()}
        >
          <Paperclip className="h-4 w-4" />
          <span className="sr-only">Attach a file</span>
        </Button>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={
            status === "uploading"
              ? "Uploading…"
              : status === "streaming"
                ? "Kyro is working…"
                : "Ask Kyro, or paste an RFQ…"
          }
          rows={1}
          disabled={busy}
          className="max-h-32 min-h-9 flex-1 resize-none rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-60"
        />
        {status === "streaming" ? (
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="h-9 w-9 shrink-0"
            onClick={onStop}
          >
            <Square className="h-3.5 w-3.5" />
            <span className="sr-only">Stop</span>
          </Button>
        ) : (
          <Button
            type="submit"
            size="icon"
            className="h-9 w-9 shrink-0"
            disabled={busy || (!text.trim() && !files.length)}
          >
            <Send className="h-4 w-4" />
            <span className="sr-only">Send</span>
          </Button>
        )}
      </div>
    </form>
  );
}

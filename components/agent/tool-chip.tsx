"use client";

import { Check, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToolChipData = {
  id: string;
  name: string;
  label: string;
  status: "running" | "ok" | "error";
  summary?: string;
};

/** Inline activity pill for one tool call inside an assistant turn. */
export function ToolChip({ chip }: { chip: ToolChipData }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        chip.status === "running" && "border-primary/40 bg-primary/10 text-foreground",
        chip.status === "ok" && "border-success/30 bg-success/10 text-success",
        chip.status === "error" && "border-destructive/30 bg-destructive/10 text-destructive",
      )}
    >
      {chip.status === "running" ? (
        <Loader2 className="h-3 w-3 animate-spin" />
      ) : chip.status === "ok" ? (
        <Check className="h-3 w-3" />
      ) : (
        <X className="h-3 w-3" />
      )}
      {chip.status === "running" ? chip.label : (chip.summary ?? chip.label)}
    </span>
  );
}

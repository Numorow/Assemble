"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { MessageSquare, SquarePen, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { deleteConversation } from "@/lib/actions/agent";
import type { ConversationListItem } from "@/lib/agent/conversations";

export function ConversationList({
  conversations,
  selectedId,
}: {
  conversations: ConversationListItem[];
  selectedId: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function remove(id: string) {
    start(async () => {
      const res = await deleteConversation(id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      if (selectedId === id) router.push("/admin/agent");
      router.refresh();
    });
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-1 pb-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Conversations
        </p>
        <Button size="icon" variant="ghost" className="h-7 w-7" asChild title="New conversation">
          <Link href="/admin/agent">
            <SquarePen className="h-3.5 w-3.5" />
            <span className="sr-only">New conversation</span>
          </Link>
        </Button>
      </div>
      <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto pr-1">
        {conversations.length === 0 && (
          <p className="px-2 py-4 text-xs text-muted-foreground">
            Nothing yet — your chats with Kyro land here.
          </p>
        )}
        {conversations.map((c) => (
          <div
            key={c.id}
            className={cn(
              "group flex items-center gap-1 rounded-md",
              selectedId === c.id ? "bg-muted" : "hover:bg-muted/60",
            )}
          >
            <Link
              href={`/admin/agent?c=${c.id}`}
              className="flex min-w-0 flex-1 items-center gap-2 px-2 py-2 text-sm"
            >
              <MessageSquare className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate">{c.title ?? "Untitled"}</span>
            </Link>
            <button
              type="button"
              disabled={pending}
              onClick={() => remove(c.id)}
              className="mr-1 hidden shrink-0 rounded p-1 text-muted-foreground hover:text-destructive group-hover:block"
              aria-label={`Delete "${c.title ?? "Untitled"}"`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

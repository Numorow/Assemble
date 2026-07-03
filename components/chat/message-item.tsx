import { format, parseISO } from "date-fns";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/lib/queries/chat";

function senderName(m: ChatMessage) {
  return m.sender?.preferred_name || m.sender?.full_name || "Member";
}

function senderInitials(m: ChatMessage) {
  const base = m.sender?.full_name || senderName(m);
  const parts = base.trim().split(/\s+/);
  return parts.length === 1
    ? parts[0].slice(0, 2).toUpperCase()
    : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function time(iso: string) {
  try {
    return format(parseISO(iso), "h:mma");
  } catch {
    return "";
  }
}

export function MessageItem({
  message,
  prev,
  agentProfileId = null,
}: {
  message: ChatMessage;
  prev?: ChatMessage;
  agentProfileId?: string | null;
}) {
  const isAgent = !!agentProfileId && message.sender_id === agentProfileId;
  const grouped =
    !!prev &&
    prev.sender_id === message.sender_id &&
    !message.is_announcement &&
    !prev.is_announcement &&
    new Date(message.created_at).getTime() -
      new Date(prev.created_at).getTime() <
      5 * 60 * 1000;

  if (message.is_announcement) {
    return (
      <div className="my-3 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2">
        <div className="mb-0.5 flex items-center gap-2 text-xs font-semibold text-warning">
          📣 {senderName(message)} · {time(message.created_at)}
        </div>
        <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>
      </div>
    );
  }

  return (
    <div className={cn("flex gap-3", grouped ? "mt-0.5" : "mt-3")}>
      <div className="w-8 shrink-0">
        {!grouped && (
          <Avatar className="h-8 w-8">
            {message.sender?.avatar_url && (
              <AvatarImage src={message.sender.avatar_url} alt={senderName(message)} />
            )}
            <AvatarFallback className="text-xs">
              {senderInitials(message)}
            </AvatarFallback>
          </Avatar>
        )}
      </div>
      <div className="min-w-0 flex-1">
        {!grouped && (
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-semibold">{senderName(message)}</span>
            {isAgent && (
              <span className="rounded bg-primary px-1 py-px text-[9px] font-bold leading-tight text-primary-foreground">
                AI
              </span>
            )}
            <span className="text-[11px] text-muted-foreground">
              {time(message.created_at)}
            </span>
          </div>
        )}
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
          {message.body}
        </p>
      </div>
    </div>
  );
}

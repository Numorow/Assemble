"use client";

import { useState, useTransition } from "react";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { toggleAgentInRoom } from "@/lib/actions/agent";

/**
 * Per-room Kyro membership toggle (chat room header, admins only). When on,
 * anyone in the room can summon Kyro with "@kyro …" for read-only,
 * event-scoped answers.
 */
export function AgentRoomToggle({
  roomId,
  initialEnabled,
}: {
  roomId: string;
  initialEnabled: boolean;
}) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [, start] = useTransition();

  function toggle(next: boolean) {
    setEnabled(next); // optimistic
    start(async () => {
      const res = await toggleAgentInRoom(roomId, next);
      if (res.error) {
        setEnabled(!next);
        toast.error(res.error);
        return;
      }
      toast.success(
        next
          ? "Kyro joined — anyone here can ask it with @kyro"
          : "Kyro removed from this chat",
      );
    });
  }

  return (
    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
      <Sparkles className="h-3.5 w-3.5 text-primary" />
      <span className="hidden sm:inline">Kyro</span>
      <Switch checked={enabled} onCheckedChange={toggle} aria-label="Kyro in this chat" />
    </label>
  );
}

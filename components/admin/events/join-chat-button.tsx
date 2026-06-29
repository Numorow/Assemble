"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MessageSquarePlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { joinEventChat } from "@/app/(admin)/admin/events/actions";

export function JoinChatButton({ roomId }: { roomId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await joinEventChat(roomId);
          if (res.error) toast.error(res.error);
          else {
            toast.success("Joined site chat");
            router.refresh();
          }
        })
      }
    >
      {pending ? (
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      ) : (
        <MessageSquarePlus className="mr-2 h-4 w-4" />
      )}
      Join site chat
    </Button>
  );
}

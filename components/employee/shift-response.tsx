"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { respondToShift } from "@/app/(employee)/app/actions";
import type { ShiftConfirmStatus } from "@/lib/constants/shifts";

export function ShiftResponse({
  shiftId,
  status,
  size = "default",
}: {
  shiftId: string;
  status: ShiftConfirmStatus;
  size?: "default" | "sm";
}) {
  const [pending, start] = useTransition();
  const router = useRouter();

  const respond = (accept: boolean) =>
    start(async () => {
      const res = await respondToShift(shiftId, accept);
      if (res.error) toast.error(res.error);
      else {
        toast.success(accept ? "Shift accepted" : "Shift declined");
        router.refresh();
      }
    });

  // Terminal/non-actionable states.
  if (status === "cancelled")
    return <p className="text-sm text-muted-foreground">This shift was cancelled.</p>;

  if (status === "accepted")
    return (
      <div className={cn("flex items-center gap-3", size === "sm" && "text-sm")}>
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
          <Check className="h-4 w-4" /> You&apos;re going
        </span>
        <button
          type="button"
          disabled={pending}
          onClick={() => respond(false)}
          className="text-xs text-muted-foreground underline underline-offset-2 hover:text-destructive disabled:opacity-50"
        >
          Can&apos;t make it?
        </button>
      </div>
    );

  if (status === "declined")
    return (
      <div className={cn("flex items-center gap-3", size === "sm" && "text-sm")}>
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-destructive">
          <X className="h-4 w-4" /> You declined
        </span>
        <button
          type="button"
          disabled={pending}
          onClick={() => respond(true)}
          className="text-xs text-muted-foreground underline underline-offset-2 hover:text-success disabled:opacity-50"
        >
          Accept instead
        </button>
      </div>
    );

  // Actionable: sent / viewed / no_response.
  return (
    <div className="flex gap-2">
      <Button
        className="flex-1"
        size={size === "sm" ? "sm" : "default"}
        disabled={pending}
        onClick={() => respond(true)}
      >
        <Check className="mr-1.5 h-4 w-4" /> Accept
      </Button>
      <Button
        variant="outline"
        className="flex-1"
        size={size === "sm" ? "sm" : "default"}
        disabled={pending}
        onClick={() => respond(false)}
      >
        <X className="mr-1.5 h-4 w-4" /> Decline
      </Button>
    </div>
  );
}

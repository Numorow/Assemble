"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock, Unlock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { exportAndLockPeriod, unlockPeriod } from "@/app/(admin)/admin/timesheets/actions";

export function LockButton({
  periodId,
  locked,
  canLock,
}: {
  periodId: string;
  locked: boolean;
  canLock: boolean;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();

  if (locked) {
    if (!canLock) return null;
    return (
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await unlockPeriod(periodId);
            if (res.error) toast.error(res.error);
            else {
              toast.success("Period unlocked");
              router.refresh();
            }
          })
        }
      >
        <Unlock className="mr-1.5 h-4 w-4" /> Unlock period
      </Button>
    );
  }

  return (
    <Button
      size="sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await exportAndLockPeriod(periodId);
          if (res.error) toast.error(res.error);
          else {
            toast.success(`Locked ${res.count ?? 0} approved timesheet(s)`);
            router.refresh();
          }
        })
      }
    >
      <Lock className="mr-1.5 h-4 w-4" /> Mark exported &amp; lock
    </Button>
  );
}

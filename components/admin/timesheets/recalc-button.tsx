"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { recalculatePayPeriod } from "@/app/(admin)/admin/timesheets/actions";

export function RecalcButton({ periodId }: { periodId: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await recalculatePayPeriod(periodId);
          if (res.error) toast.error(res.error);
          else {
            toast.success(`Recalculated${res.count != null ? ` · ${res.count} updated` : ""}`);
            router.refresh();
          }
        })
      }
    >
      <RefreshCw className="mr-1.5 h-4 w-4" /> Recalculate
    </Button>
  );
}

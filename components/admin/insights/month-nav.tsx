"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function MonthNav({ monthKey }: { monthKey: string }) {
  const router = useRouter();
  const [y, m] = monthKey.split("-").map(Number);
  const label = `${MONTHS[m - 1]} ${y}`;

  function step(delta: number) {
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    const next = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    router.push(`/admin/insights?month=${next}`);
  }

  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="icon" onClick={() => step(-1)}>
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <span className="min-w-36 text-center text-sm font-medium">{label}</span>
      <Button variant="ghost" size="icon" onClick={() => step(1)}>
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}

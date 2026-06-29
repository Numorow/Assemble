"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ExportMenu({ periodId }: { periodId: string }) {
  const base = `/admin/payroll/export?period=${periodId}`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <Download className="mr-1.5 h-4 w-4" /> Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <a href={`${base}&format=csv`}>CSV</a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={`${base}&format=xlsx`}>Excel (.xlsx)</a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={`${base}&format=pdf`}>PDF summary</a>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

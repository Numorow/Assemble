"use client";

import { Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { AdminSidebarNav } from "./sidebar";

export function AdminMobileNav() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden">
          <Menu className="h-5 w-5" />
          <span className="sr-only">Open menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="w-64 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
      >
        <SheetTitle className="flex items-center gap-2 px-5 pt-5 text-sidebar-foreground">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary-foreground text-sm font-extrabold text-primary">
            A
          </span>
          <span className="font-semibold">Assemble</span>
        </SheetTitle>
        <AdminSidebarNav />
      </SheetContent>
    </Sheet>
  );
}

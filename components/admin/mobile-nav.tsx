"use client";

import { Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { AdminSidebarNav } from "./sidebar";
import { Logo } from "@/components/brand/logo";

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
          <Logo size="md" tone="onDark" />
          <span className="font-display text-base font-bold tracking-wide text-primary">
            assemble
          </span>
        </SheetTitle>
        <AdminSidebarNav />
      </SheetContent>
    </Sheet>
  );
}

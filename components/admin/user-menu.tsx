"use client";

import Link from "next/link";
import {
  FileText,
  LayoutDashboard,
  LogOut,
  Monitor,
  Settings,
  Smartphone,
  UserCircle,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function UserMenu({
  name,
  email,
  initials,
  roleLabel,
  avatarUrl,
  surface = "admin",
  isAdmin = true,
  hasCrewProfile = false,
}: {
  name: string;
  email: string | null;
  initials: string;
  roleLabel: string;
  avatarUrl: string | null;
  surface?: "admin" | "employee";
  isAdmin?: boolean;
  hasCrewProfile?: boolean;
}) {
  const onAdminSurface = surface === "admin";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Avatar className="h-10 w-10">
          {avatarUrl && <AvatarImage src={avatarUrl} alt={name} />}
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <div className="flex flex-col">
            <span className="truncate text-sm font-medium">{name}</span>
            {email && (
              <span className="truncate text-xs font-normal text-muted-foreground">
                {email}
              </span>
            )}
            <span className="mt-1 text-xs font-normal text-muted-foreground">
              {roleLabel}
            </span>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {/* Dual-role users switch between the admin console and the crew app */}
        {onAdminSurface && hasCrewProfile && (
          <DropdownMenuItem asChild>
            <Link href="/app" className="flex w-full items-center">
              <Smartphone className="mr-2 h-4 w-4" />
              Crew view
            </Link>
          </DropdownMenuItem>
        )}
        {!onAdminSurface && isAdmin && (
          <DropdownMenuItem asChild>
            <Link href="/admin" className="flex w-full items-center">
              <LayoutDashboard className="mr-2 h-4 w-4" />
              Admin console
            </Link>
          </DropdownMenuItem>
        )}

        <DropdownMenuItem asChild>
          <Link
            href={onAdminSurface ? "/admin/account" : "/app/profile"}
            className="flex w-full items-center"
          >
            <UserCircle className="mr-2 h-4 w-4" />
            Profile
          </Link>
        </DropdownMenuItem>
        {isAdmin && (
          <>
            <DropdownMenuItem asChild>
              <Link href="/admin/settings" className="flex w-full items-center">
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/admin/audit" className="flex w-full items-center">
                <FileText className="mr-2 h-4 w-4" />
                Audit
              </Link>
            </DropdownMenuItem>
            {onAdminSurface && (
              <DropdownMenuItem asChild>
                <Link href="/admin/download" className="flex w-full items-center">
                  <Monitor className="mr-2 h-4 w-4" />
                  Desktop app
                </Link>
              </DropdownMenuItem>
            )}
          </>
        )}
        <DropdownMenuSeparator />
        <div className="px-2 py-1.5">
          <p className="mb-1.5 px-0.5 text-xs font-medium text-muted-foreground">
            Theme
          </p>
          <ThemeToggle className="flex w-full justify-between" />
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <form action="/auth/signout" method="post" className="w-full">
            <button type="submit" className="flex w-full items-center">
              <LogOut className="mr-2 h-4 w-4" />
              Sign out
            </button>
          </form>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

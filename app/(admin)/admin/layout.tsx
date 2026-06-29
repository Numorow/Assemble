import { redirect } from "next/navigation";
import { getSessionUser, displayName, initials } from "@/lib/auth";
import { isAdminRole, ROLE_LABELS } from "@/lib/constants/roles";
import {
  listMyNotifications,
  countUnreadNotifications,
} from "@/lib/queries/employee";
import { AdminSidebarNav } from "@/components/admin/sidebar";
import { AdminMobileNav } from "@/components/admin/mobile-nav";
import { UserMenu } from "@/components/admin/user-menu";
import { NotificationBell } from "@/components/notifications/notification-bell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!isAdminRole(user.role)) redirect("/app");

  const [notifications, unread] = await Promise.all([
    listMyNotifications(),
    countUnreadNotifications(),
  ]);

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Fixed desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
        <div className="flex h-16 items-center gap-2 px-5">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary-foreground text-sm font-extrabold text-primary">
            A
          </span>
          <div className="leading-tight">
            <div className="text-sm font-semibold text-sidebar-accent-foreground">
              Assemble
            </div>
            <div className="text-[10px] uppercase tracking-wide text-sidebar-foreground/60">
              by Kyron
            </div>
          </div>
        </div>
        <AdminSidebarNav />
        <div className="px-5 py-4 text-[10px] text-sidebar-foreground/40">
          Internal workforce console
        </div>
      </aside>

      {/* Main column */}
      <div className="md:pl-60">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur">
          <AdminMobileNav />
          <div className="flex-1" />
          <NotificationBell
            userId={user.id}
            surface="admin"
            initialItems={notifications}
            initialUnread={unread}
          />
          <UserMenu
            name={displayName(user)}
            email={user.email}
            initials={initials(user)}
            roleLabel={user.role ? ROLE_LABELS[user.role] : "—"}
            avatarUrl={user.avatarUrl}
          />
        </header>
        <main className="p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}

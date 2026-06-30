import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser, displayName, initials } from "@/lib/auth";
import { isAdminRole, ROLE_LABELS } from "@/lib/constants/roles";
import {
  listMyNotifications,
  countUnreadNotifications,
} from "@/lib/queries/employee";
import { AdminMobileNav } from "@/components/admin/mobile-nav";
import { AdminHeaderNav, AdminDashboardLink } from "@/components/admin/header-nav";
import { UserMenu } from "@/components/admin/user-menu";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { Logo } from "@/components/brand/logo";
import { KyronLogo } from "@/components/brand/kyron-logo";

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
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-sidebar-border bg-sidebar px-4 text-sidebar-foreground md:gap-4 md:px-6">
        <AdminMobileNav />

        {/* Brand cluster: logo + Kyron wordmark + Dashboard, desktop only */}
        <div className="hidden items-center gap-3 md:flex">
          <Link href="/admin" className="flex items-center gap-2.5">
            <Logo size="md" tone="onDark" />
            <KyronLogo tone="onDark" className="h-[29px] opacity-90" />
          </Link>
          <div className="h-6 w-px bg-sidebar-border" />
          <AdminDashboardLink />
        </div>

        <AdminHeaderNav />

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
  );
}

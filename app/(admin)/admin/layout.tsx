import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser, displayName, initials } from "@/lib/auth";
import { isAdminRole, requiresMfa, ROLE_LABELS } from "@/lib/constants/roles";
import {
  listMyNotifications,
  countUnreadNotifications,
} from "@/lib/queries/employee";
import { AdminMobileNav } from "@/components/admin/mobile-nav";
import { AdminHeaderNav, AdminDashboardLink } from "@/components/admin/header-nav";
import { UserMenu } from "@/components/admin/user-menu";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { InstallPrompt } from "@/components/pwa/install-prompt";
import { AgentMount } from "@/components/agent/agent-mount";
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
  if (requiresMfa(user.role)) {
    if (!user.mfaEnrolled) redirect("/admin/mfa-enroll");
    if (user.aal !== "aal2") redirect("/admin/mfa-challenge");
  }

  const [notifications, unread] = await Promise.all([
    listMyNotifications(),
    countUnreadNotifications(),
  ]);

  return (
    <div className="min-h-screen bg-muted/30">
      {/* pt-safe on the outer header keeps the mobile burger + profile clear of
          the notch; the inner row holds the fixed h-16 layout. */}
      <header className="pt-safe sticky top-0 z-30 border-b border-sidebar-border bg-sidebar text-sidebar-foreground">
        <div className="flex h-16 items-center gap-3 px-4 md:gap-4 md:px-6">
          <AdminMobileNav />

          {/* Brand cluster: logo + Dashboard, desktop only */}
          <div className="hidden items-center gap-3 md:flex">
            <Link href="/admin" className="flex shrink-0 items-center">
              <Logo size="md" />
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
          <KyronLogo tone="onDark" className="h-[29px] opacity-90" />
          <UserMenu
            name={displayName(user)}
            email={user.email}
            initials={initials(user)}
            roleLabel={user.role ? ROLE_LABELS[user.role] : "—"}
            avatarUrl={user.avatarUrl}
            surface="admin"
            isAdmin={isAdminRole(user.role)}
            hasCrewProfile={!!user.employeeId}
          />
        </div>
      </header>
      <main className="p-4 md:p-6">
        <InstallPrompt variant="admin" />
        {children}
      </main>
      <AgentMount />
    </div>
  );
}

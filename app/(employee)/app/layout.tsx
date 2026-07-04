import { redirect } from "next/navigation";
import { getSessionUser, displayName, initials } from "@/lib/auth";
import { isAdminRole, ROLE_LABELS } from "@/lib/constants/roles";
import {
  listMyNotifications,
  countUnreadNotifications,
} from "@/lib/queries/employee";
import { UserMenu } from "@/components/admin/user-menu";
import { EmployeeBottomNav } from "@/components/employee/bottom-nav";
import { InstallPrompt } from "@/components/pwa/install-prompt";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { Logo } from "@/components/brand/logo";

export default async function EmployeeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const [notifications, unread] = await Promise.all([
    listMyNotifications(),
    countUnreadNotifications(),
  ]);

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col bg-background">
      <header className="pt-safe sticky top-0 z-30 flex h-14 items-center justify-between border-b border-sidebar-border bg-sidebar px-4 text-sidebar-foreground">
        <div className="flex items-center gap-2">
          <Logo size="sm" />
        </div>
        <div className="flex items-center gap-1">
          <NotificationBell
            userId={user.id}
            surface="employee"
            initialItems={notifications}
            initialUnread={unread}
          />
          <UserMenu
            name={displayName(user)}
            email={user.email}
            initials={initials(user)}
            roleLabel={user.role ? ROLE_LABELS[user.role] : "—"}
            avatarUrl={user.avatarUrl}
            surface="employee"
            isAdmin={isAdminRole(user.role)}
            hasCrewProfile={!!user.employeeId}
          />
        </div>
      </header>

      <div className="pt-2">
        <InstallPrompt />
      </div>

      <main className="flex-1 px-3 pb-24">{children}</main>

      <EmployeeBottomNav />
    </div>
  );
}

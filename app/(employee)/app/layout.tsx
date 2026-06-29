import { redirect } from "next/navigation";
import { getSessionUser, displayName, initials } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { UserMenu } from "@/components/admin/user-menu";
import { EmployeeBottomNav } from "@/components/employee/bottom-nav";
import { InstallPrompt } from "@/components/pwa/install-prompt";

export default async function EmployeeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col bg-background">
      <header className="pt-safe sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/95 px-4 backdrop-blur">
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-primary text-xs font-extrabold text-primary-foreground">
            A
          </span>
          <span className="font-semibold">Assemble</span>
        </div>
        <UserMenu
          name={displayName(user)}
          email={user.email}
          initials={initials(user)}
          roleLabel={user.role ? ROLE_LABELS[user.role] : "—"}
          avatarUrl={user.avatarUrl}
        />
      </header>

      <div className="pt-2">
        <InstallPrompt />
      </div>

      <main className="flex-1 px-3 pb-24">{children}</main>

      <EmployeeBottomNav />
    </div>
  );
}

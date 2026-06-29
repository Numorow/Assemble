import { getSessionUser } from "@/lib/auth";
import { listRoles } from "@/lib/queries/settings";
import { RolesManager } from "@/components/admin/settings/roles-manager";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const [roles, user] = await Promise.all([listRoles(), getSessionUser()]);
  const canManage = (user?.roles ?? []).some(
    (r) => r === "super_admin" || r === "admin",
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage the shift roles crew can be scheduled under.
        </p>
      </div>

      {!canManage && (
        <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
          Only admins can change roles. The current list is shown below.
        </p>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Shift roles</h2>
        <p className="text-sm text-muted-foreground">
          Roles are used when building shifts and assigning crew (e.g. Site Crew,
          Forklift, Rigger). Deactivate a role to hide it from new shifts while
          keeping past records intact.
        </p>
        <RolesManager roles={roles} canManage={canManage} />
      </section>
    </div>
  );
}

import { getSessionUser } from "@/lib/auth";
import { listRoles } from "@/lib/queries/settings";
import { getAgentSettings } from "@/lib/agent/settings";
import { RolesManager } from "@/components/admin/settings/roles-manager";
import { AgentSettingsCard } from "@/components/admin/settings/agent-settings";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const [roles, user] = await Promise.all([listRoles(), getSessionUser()]);
  const canManage = (user?.roles ?? []).some(
    (r) => r === "super_admin" || r === "admin",
  );
  // app_settings is admin-only RLS — non-admins just see defaults (all off).
  const agentSettings = canManage
    ? await getAgentSettings()
    : { enabled: false, characterEnabled: false, emailAdminsEnabled: false, agentProfileId: null };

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

      {canManage && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Kyro assistant</h2>
          <p className="text-sm text-muted-foreground">
            Kyro is the AI assistant for admins — it reads RFQs and quotes,
            answers schedule questions, and operates the app with your
            permissions from the floating panel.
          </p>
          <AgentSettingsCard initial={agentSettings} canManage={canManage} />
        </section>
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

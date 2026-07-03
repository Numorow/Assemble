import { getSessionUser } from "@/lib/auth";
import { getAgentSettings } from "@/lib/agent/settings";
import { AgentWidget } from "@/components/agent/agent-widget";

/**
 * Server-side gate for the floating Kyro widget. Renders nothing unless the
 * agent is enabled AND the signed-in user is super_admin/admin (the panel is
 * deliberately narrower than isAdminRole — schedulers/payroll don't get it).
 */
export async function AgentMount() {
  const user = await getSessionUser();
  if (!user || !user.roles.some((r) => r === "super_admin" || r === "admin")) {
    return null;
  }
  const settings = await getAgentSettings();
  if (!settings.enabled) return null;

  return (
    <AgentWidget userId={user.id} characterEnabled={settings.characterEnabled} />
  );
}

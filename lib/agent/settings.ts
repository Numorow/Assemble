import "server-only";
import { createClient } from "@/lib/supabase/server";

export type AgentSettings = {
  enabled: boolean;
  characterEnabled: boolean;
  emailAdminsEnabled: boolean;
  agentProfileId: string | null;
};

export const AGENT_SETTING_KEYS = [
  "agent_enabled",
  "agent_character_enabled",
  "agent_email_admins_enabled",
] as const;

/**
 * Reads the Kyro toggles from app_settings with the caller's RLS client —
 * admin-only by policy. Non-admin surfaces must use the agent_is_enabled() /
 * agent_profile_id() RPCs instead.
 */
export async function getAgentSettings(): Promise<AgentSettings> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("app_settings")
    .select("key, value")
    .in("key", [...AGENT_SETTING_KEYS, "agent_profile_id"]);
  const map = new Map((data ?? []).map((r) => [r.key, r.value]));
  return {
    enabled: map.get("agent_enabled") === "true",
    characterEnabled: map.get("agent_character_enabled") === "true",
    emailAdminsEnabled: map.get("agent_email_admins_enabled") === "true",
    agentProfileId: map.get("agent_profile_id") ?? null,
  };
}

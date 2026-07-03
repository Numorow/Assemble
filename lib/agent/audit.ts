import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * Records a Kyro mutation in audit_logs, attributed to the admin who asked
 * for it. Actions are prefixed AGENT_ so /admin/audit can filter them.
 * Auditing must never take a completed action down with it — failures are
 * logged and swallowed.
 */
export async function logAgentAction(
  actorId: string,
  entry: {
    entityType: string;
    entityId?: string | null;
    action: string;
    before?: unknown;
    after?: unknown;
  },
): Promise<void> {
  try {
    const supabase = await createClient();
    const action = entry.action.startsWith("AGENT_")
      ? entry.action
      : `AGENT_${entry.action}`;
    const { error } = await supabase.from("audit_logs").insert({
      actor_id: actorId,
      entity_type: entry.entityType,
      entity_id: entry.entityId ?? null,
      action,
      before: (entry.before as never) ?? null,
      after: (entry.after as never) ?? null,
    });
    if (error) console.error("logAgentAction failed:", error.message);
  } catch (e) {
    console.error("logAgentAction failed:", e);
  }
}

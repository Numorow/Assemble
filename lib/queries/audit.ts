import { createClient } from "@/lib/supabase/server";

export type AuditLog = {
  id: string;
  entity_type: string | null;
  entity_id: string | null;
  action: string | null;
  created_at: string;
  actor: { full_name: string | null; preferred_name: string | null } | null;
};

/** Recent audit entries. RLS (audit_logs_select_admin) restricts this to admins. */
export async function listAuditLogs(limit = 100): Promise<AuditLog[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("audit_logs")
    .select(
      "id, entity_type, entity_id, action, created_at, actor:profiles!audit_logs_actor_id_fkey(full_name, preferred_name)",
    )
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as unknown as AuditLog[];
}

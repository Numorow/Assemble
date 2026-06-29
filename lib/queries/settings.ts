import { createClient } from "@/lib/supabase/server";

/** A shift role (stored in the `classifications` table). */
export type RoleRow = {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
};

/** Every role, active and inactive, for the Settings management screen. */
export async function listRoles(): Promise<RoleRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("classifications")
    .select("id, name, description, active")
    .order("name");
  return (data ?? []) as RoleRow[];
}

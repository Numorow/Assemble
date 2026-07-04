import { createClient } from "@/lib/supabase/server";
import type { RoleRates } from "@/lib/payroll/rates";

const RATE_COLUMNS =
  "pay_rate_ordinary, pay_rate_saturday, pay_rate_sunday, pay_rate_public_holiday, " +
  "charge_rate_ordinary, charge_rate_saturday, charge_rate_sunday, charge_rate_public_holiday";

/** A shift role (stored in the `classifications` table), including its rates. */
export type RoleRow = {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  color: string | null;
} & RoleRates;

/** Every role, active and inactive, for the Settings management screen. */
export async function listRoles(): Promise<RoleRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("classifications")
    .select(`id, name, description, active, color, ${RATE_COLUMNS}`)
    .order("name");
  return (data ?? []) as RoleRow[];
}

/** Every role's rates, keyed by classification id — for Year view / Insights. */
export async function listRoleRates(): Promise<Record<string, RoleRates>> {
  const supabase = await createClient();
  const { data } = await supabase.from("classifications").select(`id, ${RATE_COLUMNS}`);
  return Object.fromEntries((data ?? []).map(({ id, ...rates }) => [id, rates as RoleRates]));
}

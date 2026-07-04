import { createClient } from "@/lib/supabase/server";
import type { ShiftConfirmStatus, ClockStatus } from "@/lib/constants/shifts";
import type { Database } from "@/lib/database.types";

export type ClockEntry = {
  id: string;
  clock_in_at: string | null;
  clock_out_at: string | null;
  break_started_at: string | null;
  break_ended_at: string | null;
  break_minutes: number;
};

export type EmployeeShift = {
  id: string;
  event_id: string | null;
  start_at: string;
  end_at: string;
  break_minutes: number;
  location: string | null;
  report_to: string | null;
  notes: string | null;
  published_at: string | null;
  confirm_status: ShiftConfirmStatus;
  clock_status: ClockStatus;
  locked: boolean;
  is_unscheduled: boolean;
  classification: { id: string; name: string } | null;
  event: {
    id: string;
    name: string;
    venue_name: string | null;
    address: string | null;
    status: string;
  } | null;
  clock_entry: ClockEntry | null;
};

const SHIFT_SELECT =
  "id, event_id, start_at, end_at, break_minutes, location, report_to, notes, published_at, confirm_status, clock_status, locked, is_unscheduled, " +
  "classification:classifications!shifts_classification_id_fkey(id, name), " +
  "event:events!shifts_event_id_fkey(id, name, venue_name, address, status), " +
  "clock_entries(id, clock_in_at, clock_out_at, break_started_at, break_ended_at, break_minutes)";

type RawShift = Omit<EmployeeShift, "clock_entry"> & {
  clock_entries: ClockEntry[] | null;
};

function mapShift(row: RawShift): EmployeeShift {
  const { clock_entries, ...rest } = row;
  return { ...rest, clock_entry: clock_entries?.[0] ?? null };
}

/** Events a crew member may attribute an unscheduled clock-in to.
 *  Security-definer RPC: events RLS hides non-member events from crew. */
export async function listClockableEvents(): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("list_clockable_events");
  return (data ?? []) as { id: string; name: string }[];
}

/** Published shifts assigned to the crew member, oldest first. */
export async function listMyShifts(employeeId: string): Promise<EmployeeShift[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("shifts")
    .select(SHIFT_SELECT)
    .eq("assigned_employee_id", employeeId)
    .not("published_at", "is", null)
    .neq("confirm_status", "cancelled")
    .order("start_at");
  return ((data ?? []) as unknown as RawShift[]).map(mapShift);
}

export async function getMyShift(
  shiftId: string,
  employeeId: string,
): Promise<EmployeeShift | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("shifts")
    .select(SHIFT_SELECT)
    .eq("id", shiftId)
    .eq("assigned_employee_id", employeeId)
    .maybeSingle();
  return data ? mapShift(data as unknown as RawShift) : null;
}

/** The event's site-chat room id, if the member can see it. */
export async function getEventRoomId(eventId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("chat_rooms")
    .select("id")
    .eq("event_id", eventId)
    .eq("type", "event")
    .order("created_at")
    .limit(1)
    .maybeSingle();
  return data?.id ?? null;
}

export type EmployeeTimesheet = {
  id: string;
  shift_id: string;
  status: Database["public"]["Enums"]["timesheet_status"];
  worked_minutes: number;
  ordinary_minutes: number;
  overtime_minutes: number;
  saturday_minutes: number;
  sunday_minutes: number;
  public_holiday_minutes: number;
  break_minutes: number;
  created_at: string;
  event: { id: string; name: string } | null;
  shift: { start_at: string; end_at: string } | null;
};

export async function listMyTimesheets(
  employeeId: string,
): Promise<EmployeeTimesheet[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("timesheets")
    .select(
      "id, shift_id, status, worked_minutes, ordinary_minutes, overtime_minutes, saturday_minutes, sunday_minutes, public_holiday_minutes, break_minutes, created_at, " +
        "event:events!timesheets_event_id_fkey(id, name), " +
        "shift:shifts!timesheets_shift_id_fkey(start_at, end_at)",
    )
    .eq("employee_id", employeeId)
    .order("created_at", { ascending: false });
  return (data ?? []) as unknown as EmployeeTimesheet[];
}

export type AvailabilityBlock = {
  id: string;
  kind: string;
  start_at: string;
  end_at: string;
  note: string | null;
};

export async function listMyAvailability(
  employeeId: string,
): Promise<AvailabilityBlock[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("availability")
    .select("id, kind, start_at, end_at, note")
    .eq("employee_id", employeeId)
    .gte("end_at", new Date().toISOString())
    .order("start_at");
  return (data ?? []) as AvailabilityBlock[];
}

export type MyEmployee = {
  id: string;
  status: Database["public"]["Enums"]["employee_status"];
  employment_type: Database["public"]["Enums"]["employment_type"] | null;
  onboarding_complete: boolean;
  start_date: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  emergency_contact_relationship: string | null;
  classification: { id: string; name: string } | null;
};

export async function getMyEmployee(
  employeeId: string,
): Promise<MyEmployee | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("employees")
    .select(
      "id, status, employment_type, onboarding_complete, start_date, emergency_contact_name, emergency_contact_phone, emergency_contact_relationship, " +
        "classification:classifications!employees_classification_id_fkey(id, name)",
    )
    .eq("id", employeeId)
    .maybeSingle();
  return (data as unknown as MyEmployee) ?? null;
}

export type EmployeeDocument = {
  id: string;
  kind: string | null;
  original_filename: string | null;
  storage_path: string;
  size_bytes: number | null;
  created_at: string;
};

export async function listMyDocuments(
  employeeId: string,
): Promise<EmployeeDocument[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("documents")
    .select("id, kind, original_filename, storage_path, size_bytes, created_at")
    .eq("owner_employee_id", employeeId)
    .order("created_at", { ascending: false });
  return (data ?? []) as EmployeeDocument[];
}

export type AppNotification = {
  id: string;
  type: Database["public"]["Enums"]["notification_type"];
  title: string | null;
  body: string | null;
  priority: string;
  data: Database["public"]["Tables"]["notifications"]["Row"]["data"];
  read_at: string | null;
  created_at: string;
};

export async function listMyNotifications(
  limit = 30,
): Promise<AppNotification[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, type, title, body, priority, data, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as AppNotification[];
}

export type MyLicence = {
  id: string;
  number: string | null;
  issued_date: string | null;
  expiry_date: string | null;
  no_expiry: boolean;
  other_description: string | null;
  verified: boolean;
  licence_type: { id: string; name: string } | null;
  document: { id: string; storage_path: string; original_filename: string | null } | null;
};

export async function listMyLicences(employeeId: string): Promise<MyLicence[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("licences")
    .select(
      "id, number, issued_date, expiry_date, no_expiry, other_description, verified, " +
        "licence_type:licence_types(id, name), " +
        "document:documents(id, storage_path, original_filename)",
    )
    .eq("employee_id", employeeId)
    .order("created_at", { ascending: false });
  return (data ?? []) as unknown as MyLicence[];
}

export async function countUnreadNotifications(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  return count ?? 0;
}

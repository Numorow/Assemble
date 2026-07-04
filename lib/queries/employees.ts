import { createClient } from "@/lib/supabase/server";
import type { EmployeeStatus, EmploymentType } from "@/lib/constants/employees";
import type { UserRole } from "@/lib/constants/roles";

export type EmployeeListItem = {
  id: string;
  profile_id: string;
  status: EmployeeStatus;
  employment_type: EmploymentType | null;
  onboarding_complete: boolean;
  start_date: string | null;
  created_at: string;
  classification: { name: string } | null;
  profile: {
    full_name: string | null;
    preferred_name: string | null;
    email: string | null;
    mobile: string | null;
    avatar_url: string | null;
  } | null;
};

export async function listEmployees(): Promise<EmployeeListItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("employees")
    .select(
      "id, profile_id, status, employment_type, onboarding_complete, start_date, created_at, classification:classifications(name), profile:profiles(full_name, preferred_name, email, mobile, avatar_url)",
    )
    .order("created_at", { ascending: false });
  return (data ?? []) as unknown as EmployeeListItem[];
}

export async function listClassifications(): Promise<
  { id: string; name: string }[]
> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("classifications")
    .select("id, name")
    .eq("active", true)
    .order("name");
  return data ?? [];
}

export async function listLicenceTypes(): Promise<
  { id: string; name: string }[]
> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("licence_types")
    .select("id, name")
    .eq("active", true)
    .order("name");
  return data ?? [];
}

export type EmployeeDetail = {
  id: string;
  profile_id: string;
  status: EmployeeStatus;
  employment_type: EmploymentType | null;
  onboarding_complete: boolean;
  start_date: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  emergency_contact_relationship: string | null;
  internal_notes: string | null;
  classification_id: string | null;
  created_at: string;
  classification: { id: string; name: string } | null;
  profile: {
    id: string;
    full_name: string | null;
    preferred_name: string | null;
    email: string | null;
    mobile: string | null;
    avatar_url: string | null;
  } | null;
  roles: UserRole[];
  documents: {
    id: string;
    kind: string | null;
    original_filename: string | null;
    storage_path: string;
    mime_type: string | null;
    size_bytes: number | null;
    created_at: string;
  }[];
  licences: {
    id: string;
    number: string | null;
    expiry_date: string | null;
    no_expiry: boolean;
    other_description: string | null;
    verified: boolean;
    licence_type: { name: string } | null;
    document: { id: string; storage_path: string } | null;
  }[];
  availability: {
    id: string;
    kind: string;
    start_at: string;
    end_at: string;
    note: string | null;
  }[];
};

export async function getEmployeeDetail(
  id: string,
): Promise<EmployeeDetail | null> {
  const supabase = await createClient();
  const { data: employee } = await supabase
    .from("employees")
    .select(
      "id, profile_id, status, employment_type, onboarding_complete, start_date, emergency_contact_name, emergency_contact_phone, emergency_contact_relationship, internal_notes, classification_id, created_at, classification:classifications(id, name), profile:profiles(id, full_name, preferred_name, email, mobile, avatar_url)",
    )
    .eq("id", id)
    .maybeSingle();

  if (!employee) return null;
  const emp = employee as unknown as Omit<
    EmployeeDetail,
    "roles" | "documents" | "licences" | "availability"
  >;

  const nowIso = new Date().toISOString();
  const [roleRes, docRes, licRes, availRes] = await Promise.all([
    supabase.from("role_assignments").select("role").eq("user_id", emp.profile_id),
    supabase
      .from("documents")
      .select("id, kind, original_filename, storage_path, mime_type, size_bytes, created_at")
      .eq("owner_employee_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("licences")
      .select(
        "id, number, expiry_date, no_expiry, other_description, verified, licence_type:licence_types(name), document:documents(id, storage_path)",
      )
      .eq("employee_id", id),
    supabase
      .from("availability")
      .select("id, kind, start_at, end_at, note")
      .eq("employee_id", id)
      .gte("end_at", nowIso)
      .order("start_at")
      .limit(20),
  ]);

  return {
    ...emp,
    roles: (roleRes.data ?? []).map((r) => r.role) as UserRole[],
    documents: docRes.data ?? [],
    licences: (licRes.data ?? []) as unknown as EmployeeDetail["licences"],
    availability: availRes.data ?? [],
  };
}

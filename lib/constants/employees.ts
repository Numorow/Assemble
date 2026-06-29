import type { Database } from "@/lib/database.types";

export type EmploymentType = Database["public"]["Enums"]["employment_type"];
export type EmployeeStatus = Database["public"]["Enums"]["employee_status"];

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  casual: "Casual",
  contractor: "Contractor",
};

export const EMPLOYMENT_TYPES: EmploymentType[] = [
  "full_time",
  "part_time",
  "casual",
  "contractor",
];

export const EMPLOYEE_STATUS_LABELS: Record<EmployeeStatus, string> = {
  onboarding: "Onboarding",
  active: "Active",
  inactive: "Inactive",
  archived: "Archived",
};

export const EMPLOYEE_STATUSES: EmployeeStatus[] = [
  "onboarding",
  "active",
  "inactive",
  "archived",
];

export const EMPLOYEE_STATUS_STYLES: Record<EmployeeStatus, string> = {
  active: "bg-success/10 text-success",
  onboarding: "bg-warning/15 text-warning",
  inactive: "bg-muted text-muted-foreground",
  archived: "bg-muted text-muted-foreground line-through",
};

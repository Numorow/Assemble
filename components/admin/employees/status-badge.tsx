import { cn } from "@/lib/utils";
import {
  EMPLOYEE_STATUS_LABELS,
  EMPLOYEE_STATUS_STYLES,
  type EmployeeStatus,
} from "@/lib/constants/employees";

export function EmployeeStatusBadge({ status }: { status: EmployeeStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
        EMPLOYEE_STATUS_STYLES[status],
      )}
    >
      {EMPLOYEE_STATUS_LABELS[status]}
    </span>
  );
}

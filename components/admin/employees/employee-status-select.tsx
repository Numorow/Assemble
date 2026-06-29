"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateEmployeeStatus } from "@/app/(admin)/admin/employees/actions";
import {
  EMPLOYEE_STATUSES,
  EMPLOYEE_STATUS_LABELS,
  type EmployeeStatus,
} from "@/lib/constants/employees";

export function EmployeeStatusSelect({
  employeeId,
  status,
}: {
  employeeId: string;
  status: EmployeeStatus;
}) {
  const [pending, start] = useTransition();

  return (
    <Select
      defaultValue={status}
      disabled={pending}
      onValueChange={(v) =>
        start(async () => {
          const res = await updateEmployeeStatus(
            employeeId,
            v as EmployeeStatus,
          );
          if (res.error) toast.error(res.error);
          else toast.success("Status updated");
        })
      }
    >
      <SelectTrigger className="h-8 w-36">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {EMPLOYEE_STATUSES.map((s) => (
          <SelectItem key={s} value={s}>
            {EMPLOYEE_STATUS_LABELS[s]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

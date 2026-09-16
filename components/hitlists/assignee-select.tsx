"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { HitlistAssignee } from "@/lib/queries/hitlists-shared";
import { personName } from "./names";

/** "none" sentinel = unassigned, matching the schedule shift fields. */
export function AssigneeSelect({
  value,
  onChange,
  assignees,
  disabled,
  id,
}: {
  value: string | null;
  onChange: (employeeId: string | null) => void;
  assignees: HitlistAssignee[];
  disabled?: boolean;
  id?: string;
}) {
  return (
    <Select
      value={value ?? "none"}
      onValueChange={(v) => onChange(v === "none" ? null : v)}
      disabled={disabled}
    >
      <SelectTrigger id={id} className="h-10">
        <SelectValue placeholder="Anyone" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none">Anyone</SelectItem>
        {assignees.map((a) => (
          <SelectItem key={a.employee_id} value={a.employee_id}>
            {personName({ full_name: a.full_name, preferred_name: a.preferred_name })}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

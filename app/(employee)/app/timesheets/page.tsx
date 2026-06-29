import { Clock } from "lucide-react";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata = { title: "Timesheets" };

export default function EmployeeTimesheetsPage() {
  return (
    <ModulePlaceholder
      icon={Clock}
      title="Your timesheets"
      description="Track hours from your clock-ins, see approval status, and review your timesheet history per pay period."
      phase="Phase 6"
    />
  );
}

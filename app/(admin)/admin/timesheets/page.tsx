import { Clock } from "lucide-react";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata = { title: "Timesheets" };

export default function TimesheetsPage() {
  return (
    <ModulePlaceholder
      icon={Clock}
      title="Timesheets"
      description="Review timesheets generated from clock entries, approve with manual adjustments, and track the approval lifecycle."
      phase="Phase 6"
    />
  );
}

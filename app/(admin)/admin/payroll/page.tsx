import { Banknote } from "lucide-react";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata = { title: "Payroll" };

export default function PayrollPage() {
  return (
    <ModulePlaceholder
      icon={Banknote}
      title="Payroll"
      description="Pay periods, configurable pay rules, fortnightly cycle, penalty/TOIL calculation and payroll-ready CSV / Excel / PDF exports."
      phase="Phase 6"
    />
  );
}

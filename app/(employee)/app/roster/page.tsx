import { CalendarDays } from "lucide-react";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata = { title: "Roster" };

export default function RosterPage() {
  return (
    <ModulePlaceholder
      icon={CalendarDays}
      title="Your roster"
      description="View upcoming and past shifts, accept or decline published shifts, and add them to your calendar."
      phase="Phase 5"
    />
  );
}

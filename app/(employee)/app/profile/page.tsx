import { User } from "lucide-react";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <ModulePlaceholder
      icon={User}
      title="Your profile"
      description="Personal details, emergency contact, documents and licences, plus your availability."
      phase="Phase 2"
    />
  );
}

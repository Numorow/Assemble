import { Lock } from "lucide-react";
import { getSessionUser, displayName, initials } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { getMyEmployee } from "@/lib/queries/employee";
import { AvatarUpload } from "@/components/profile/avatar-upload";
import { Card, CardContent } from "@/components/ui/card";
import {
  ProfileForm,
  EmergencyContactForm,
} from "@/components/employee/profile-form";

export const metadata = { title: "My account" };

export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const employee = user.employeeId ? await getMyEmployee(user.employeeId) : null;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My account</h1>
        <p className="text-sm text-muted-foreground">
          Update your name, photo and contact details.
        </p>
      </div>

      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex items-center gap-3">
            <AvatarUpload
              userId={user.id}
              avatarUrl={user.avatarUrl}
              name={displayName(user)}
              initials={initials(user)}
            />
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold">{displayName(user)}</p>
              <p className="text-sm text-muted-foreground">
                {user.role ? ROLE_LABELS[user.role] : "Staff"}
              </p>
            </div>
          </div>

          {user.email && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Lock className="h-3 w-3 shrink-0" />
              <span className="truncate">{user.email}</span>
              <span className="shrink-0 text-xs">· read-only</span>
            </p>
          )}

          <ProfileForm
            fullName={user.fullName ?? ""}
            preferredName={user.preferredName ?? ""}
            mobile={user.mobile ?? ""}
          />
        </CardContent>
      </Card>

      {employee && (
        <Card>
          <CardContent className="space-y-3 p-5">
            <h2 className="text-sm font-semibold">Emergency contact</h2>
            <EmergencyContactForm
              name={employee.emergency_contact_name ?? ""}
              phone={employee.emergency_contact_phone ?? ""}
              relationship={employee.emergency_contact_relationship ?? ""}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

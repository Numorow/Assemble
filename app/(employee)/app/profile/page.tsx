import { LogOut, Lock } from "lucide-react";
import { getSessionUser, displayName, initials } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants/roles";
import {
  getMyEmployee,
  listMyAvailability,
  listMyDocuments,
  listMyLicences,
} from "@/lib/queries/employee";
import { listLicenceTypes } from "@/lib/queries/employees";
import { AvatarUpload } from "@/components/profile/avatar-upload";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ProfileForm,
  EmergencyContactForm,
} from "@/components/employee/profile-form";
import { AvailabilityManager } from "@/components/employee/availability-manager";
import { DocumentManager } from "@/components/employee/document-manager";
import { LicenceUploader } from "@/components/employee/licence-uploader";
import { PushToggle } from "@/components/notifications/push-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { KyronLogo } from "@/components/brand/kyron-logo";

export const metadata = { title: "Profile" };

const EMPLOYMENT_LABELS: Record<string, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  casual: "Casual",
  contractor: "Contractor",
};

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <h2 className="text-sm font-semibold">{title}</h2>
        {children}
      </CardContent>
    </Card>
  );
}

export default async function ProfilePage() {
  const user = await getSessionUser();
  if (!user) return null;

  const employee = user.employeeId ? await getMyEmployee(user.employeeId) : null;
  const [availability, documents, licences, licenceTypes] = user.employeeId
    ? await Promise.all([
        listMyAvailability(user.employeeId),
        listMyDocuments(user.employeeId),
        listMyLicences(user.employeeId),
        listLicenceTypes(),
      ])
    : [[], [], [], []];

  return (
    <div className="space-y-4 py-3">
      {/* Identity */}
      <div className="flex items-center gap-3">
        <AvatarUpload
          userId={user.id}
          avatarUrl={user.avatarUrl}
          name={displayName(user)}
          initials={initials(user)}
        />
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold tracking-tight">
            {displayName(user)}
          </h1>
          <p className="text-sm text-muted-foreground">
            {[
              user.role ? ROLE_LABELS[user.role] : null,
              employee?.classification?.name,
              employee?.employment_type
                ? EMPLOYMENT_LABELS[employee.employment_type]
                : null,
            ]
              .filter(Boolean)
              .join(" · ") || "Crew"}
          </p>
        </div>
      </div>

      {/* Notifications */}
      <Section title="Notifications">
        <PushToggle />
      </Section>

      {/* Appearance */}
      <Section title="Appearance">
        <ThemeToggle />
      </Section>

      {/* Personal details */}
      <Section title="Personal details">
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
      </Section>

      {user.employeeId ? (
        <>
          <Section title="Emergency contact">
            <EmergencyContactForm
              name={employee?.emergency_contact_name ?? ""}
              phone={employee?.emergency_contact_phone ?? ""}
              relationship={employee?.emergency_contact_relationship ?? ""}
            />
          </Section>

          <Section title="Availability">
            <AvailabilityManager blocks={availability} />
          </Section>

          <Section title="Licences">
            <LicenceUploader
              employeeId={user.employeeId}
              licences={licences}
              licenceTypes={licenceTypes}
            />
          </Section>

          <Section title="Documents">
            <DocumentManager employeeId={user.employeeId} documents={documents} />
          </Section>
        </>
      ) : (
        <Card>
          <CardContent className="p-4 text-sm text-muted-foreground">
            Your crew profile isn&apos;t linked yet — an admin will finish your
            onboarding to unlock emergency contact, availability and documents.
          </CardContent>
        </Card>
      )}

      <form action="/auth/signout" method="post">
        <Button type="submit" variant="outline" className="w-full">
          <LogOut className="mr-2 h-4 w-4" /> Sign out
        </Button>
      </form>

      <div className="flex flex-col items-center gap-1.5 pt-2">
        <KyronLogo className="h-[19px] opacity-70" />
        <p className="text-[10px] text-muted-foreground">
          An internal tool by Kyron Events
        </p>
      </div>
    </div>
  );
}

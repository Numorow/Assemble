import { LogOut } from "lucide-react";
import { getSessionUser, displayName, initials } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants/roles";
import {
  getMyEmployee,
  listMyAvailability,
  listMyDocuments,
} from "@/lib/queries/employee";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ProfileForm,
  EmergencyContactForm,
} from "@/components/employee/profile-form";
import { AvailabilityManager } from "@/components/employee/availability-manager";
import { DocumentManager } from "@/components/employee/document-manager";
import { PushToggle } from "@/components/notifications/push-toggle";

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
  const [availability, documents] = user.employeeId
    ? await Promise.all([
        listMyAvailability(user.employeeId),
        listMyDocuments(user.employeeId),
      ])
    : [[], []];

  return (
    <div className="space-y-4 py-3">
      {/* Identity */}
      <div className="flex items-center gap-3">
        <Avatar className="h-14 w-14">
          {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt={displayName(user)} />}
          <AvatarFallback className="text-lg">{initials(user)}</AvatarFallback>
        </Avatar>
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

      {/* Personal details */}
      <Section title="Personal details">
        <div className="space-y-1 text-sm">
          {user.fullName && (
            <p>
              <span className="text-muted-foreground">Name: </span>
              {user.fullName}
            </p>
          )}
          {user.email && (
            <p className="truncate">
              <span className="text-muted-foreground">Email: </span>
              {user.email}
            </p>
          )}
        </div>
        <ProfileForm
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

          <Section title="Documents & licences">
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
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  FileText,
  ShieldCheck,
  CalendarClock,
} from "lucide-react";
import {
  getEmployeeDetail,
  listClassifications,
  listLicenceTypes,
} from "@/lib/queries/employees";
import { getSessionUser } from "@/lib/auth";
import { EMPLOYMENT_TYPE_LABELS } from "@/lib/constants/employees";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { formatDate } from "@/lib/format";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmployeeStatusSelect } from "@/components/admin/employees/employee-status-select";
import { OnboardingChecklist } from "@/components/admin/employees/onboarding-checklist";
import { EditEmployeeForm } from "@/components/admin/employees/edit-employee-form";
import { DeleteEmployeeButton } from "@/components/admin/employees/delete-employee-button";
import { LicenceManager } from "@/components/admin/employees/licence-manager";
import { RoleUpgradeControl } from "@/components/admin/employees/role-upgrade-control";
import { AvatarUpload } from "@/components/profile/avatar-upload";
import { setEmployeeAvatarUrl } from "@/app/(admin)/admin/employees/actions";

export const metadata = { title: "Person" };

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

export default async function EmployeeDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const [employee, classifications, licenceTypes, user] = await Promise.all([
    getEmployeeDetail(params.id),
    listClassifications(),
    listLicenceTypes(),
    getSessionUser(),
  ]);
  if (!employee) notFound();

  const canDelete = (user?.roles ?? []).some(
    (r) => r === "super_admin" || r === "admin",
  );
  const canManageRoles = user?.role === "super_admin";
  const isSelf = user?.id === employee.profile_id;
  const isSuperAdminTarget = employee.roles.includes("super_admin");
  const otherRoles = employee.roles.filter(
    (r) => r !== "admin" && r !== "scheduler" && r !== "super_admin",
  );

  const p = employee.profile;
  const name = p?.preferred_name || p?.full_name || p?.email || "Unknown";
  const base = p?.full_name || p?.email || "U";
  const parts = base.trim().split(/\s+/);
  const initials =
    parts.length === 1
      ? parts[0].slice(0, 2).toUpperCase()
      : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();

  return (
    <div className="space-y-6">
      <Link
        href="/admin/employees"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> People
      </Link>

      {/* Header */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {canManageRoles && employee.profile_id ? (
              <AvatarUpload
                userId={employee.profile_id}
                avatarUrl={p?.avatar_url ?? null}
                name={name}
                initials={initials}
                persistUrl={setEmployeeAvatarUrl.bind(null, employee.profile_id)}
              />
            ) : (
              <Avatar className="h-14 w-14">
                {p?.avatar_url && <AvatarImage src={p.avatar_url} alt={name} />}
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
            )}
            <div>
              <h1 className="text-xl font-bold tracking-tight">{name}</h1>
              <p className="text-sm text-muted-foreground">{p?.email ?? "—"}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {employee.employment_type && (
                  <Badge variant="secondary">
                    {EMPLOYMENT_TYPE_LABELS[employee.employment_type]}
                  </Badge>
                )}
                {employee.classification && (
                  <Badge variant="secondary">
                    {employee.classification.name}
                  </Badge>
                )}
                {otherRoles.map((r) => (
                  <Badge key={r} variant="outline">
                    {ROLE_LABELS[r]}
                  </Badge>
                ))}
                {isSuperAdminTarget ? (
                  <Badge variant="outline">{ROLE_LABELS.super_admin}</Badge>
                ) : canManageRoles ? (
                  <RoleUpgradeControl
                    employeeId={employee.id}
                    targetProfileId={employee.profile_id}
                    currentRoles={employee.roles}
                    isSelf={isSelf}
                  />
                ) : (
                  (employee.roles.includes("admin") ||
                    employee.roles.includes("scheduler")) && (
                    <Badge variant="outline">
                      {
                        ROLE_LABELS[
                          employee.roles.includes("admin")
                            ? "admin"
                            : "scheduler"
                        ]
                      }
                    </Badge>
                  )
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-col items-start gap-1 sm:items-end">
            <span className="text-xs text-muted-foreground">Status</span>
            <EmployeeStatusSelect
              employeeId={employee.id}
              status={employee.status}
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left column */}
        <div className="space-y-6">
          <Card>
            <CardContent className="p-5">
              <OnboardingChecklist employee={employee} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <h2 className="text-sm font-semibold">Contact</h2>
            </CardHeader>
            <CardContent className="space-y-2 p-5 pt-0 text-sm">
              <Row label="Mobile" value={p?.mobile ?? "—"} />
              <Row label="Start date" value={formatDate(employee.start_date)} />
              <Row
                label="Emergency"
                value={
                  employee.emergency_contact_name
                    ? `${employee.emergency_contact_name}${
                        employee.emergency_contact_phone
                          ? ` · ${employee.emergency_contact_phone}`
                          : ""
                      }`
                    : "—"
                }
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <h2 className="text-sm font-semibold">Documents</h2>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="p-5 pt-0 text-sm">
              {employee.documents.length ? (
                <ul className="space-y-2">
                  {employee.documents.map((d) => (
                    <li key={d.id} className="flex justify-between gap-2">
                      <span className="truncate">
                        {d.original_filename ?? d.kind ?? "Document"}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatDate(d.created_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">No documents uploaded.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <h2 className="text-sm font-semibold">Licences &amp; tickets</h2>
              <ShieldCheck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="p-5 pt-0">
              <LicenceManager
                employeeId={employee.id}
                licences={employee.licences}
                licenceTypes={licenceTypes}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <h2 className="text-sm font-semibold">Upcoming availability</h2>
              <CalendarClock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="p-5 pt-0 text-sm">
              {employee.availability.length ? (
                <ul className="space-y-2">
                  {employee.availability.map((a) => (
                    <li key={a.id} className="flex justify-between gap-2">
                      <span className="capitalize">{a.kind}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatDate(a.start_at)} – {formatDate(a.end_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">
                  No availability submitted.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right column — edit */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="pb-2">
              <h2 className="text-base font-semibold">Edit details</h2>
              <p className="text-sm text-muted-foreground">
                Update profile, employment and emergency contact information.
              </p>
            </CardHeader>
            <CardContent className="p-5 pt-2">
              <EditEmployeeForm
                employee={employee}
                classifications={classifications}
              />
            </CardContent>
          </Card>
        </div>
      </div>

      {canDelete && (
        <Card className="border-destructive/30">
          <CardHeader className="pb-2">
            <h2 className="text-sm font-semibold text-destructive">
              Danger zone
            </h2>
            <p className="text-sm text-muted-foreground">
              Permanently delete this person and their login. Only possible
              when they have no shift, timesheet or clock history — otherwise
              archive them.
            </p>
          </CardHeader>
          <CardContent className="p-5 pt-0">
            <DeleteEmployeeButton employeeId={employee.id} name={name} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

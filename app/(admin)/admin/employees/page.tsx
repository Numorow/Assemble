import { listEmployees, listClassifications } from "@/lib/queries/employees";
import { EmployeesTable } from "@/components/admin/employees/employees-table";
import { InviteEmployeeDialog } from "@/components/admin/employees/invite-employee-dialog";

export const metadata = { title: "Employees" };

export default async function EmployeesPage() {
  const [employees, classifications] = await Promise.all([
    listEmployees(),
    listClassifications(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Employees</h1>
          <p className="text-sm text-muted-foreground">
            Manage crew records, onboarding and availability.
          </p>
        </div>
        <InviteEmployeeDialog classifications={classifications} />
      </div>

      <EmployeesTable employees={employees} />
    </div>
  );
}

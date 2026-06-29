import { Check, Circle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EmployeeDetail } from "@/lib/queries/employees";

export function OnboardingChecklist({
  employee,
}: {
  employee: EmployeeDetail;
}) {
  const p = employee.profile;
  const items: { label: string; done: boolean }[] = [
    { label: "Account created", done: true },
    {
      label: "Profile details",
      done: !!(p?.full_name && p?.mobile),
    },
    {
      label: "Emergency contact",
      done: !!(
        employee.emergency_contact_name && employee.emergency_contact_phone
      ),
    },
    { label: "Documents uploaded", done: employee.documents.length > 0 },
    { label: "Licences / tickets", done: employee.licences.length > 0 },
    { label: "Approved for rostering", done: employee.onboarding_complete },
  ];
  const done = items.filter((i) => i.done).length;
  const pct = Math.round((done / items.length) * 100);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">Onboarding</span>
        <span className="text-muted-foreground">
          {done}/{items.length}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-success transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
      <ul className="space-y-2">
        {items.map((i) => (
          <li key={i.label} className="flex items-center gap-2 text-sm">
            {i.done ? (
              <Check className="h-4 w-4 text-success" />
            ) : (
              <Circle className="h-4 w-4 text-muted-foreground/40" />
            )}
            <span className={cn(!i.done && "text-muted-foreground")}>
              {i.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

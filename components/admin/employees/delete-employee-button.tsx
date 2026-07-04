"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteEmployee } from "@/app/(admin)/admin/employees/actions";

export function DeleteEmployeeButton({
  employeeId,
  name,
}: {
  employeeId: string;
  name: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const done = () => {
    toast.success(`${name} deleted`);
    router.push("/admin/employees");
  };

  return (
    <Button
      variant="outline"
      size="sm"
      className="text-destructive"
      disabled={pending}
      onClick={() => {
        if (
          !window.confirm(
            `Permanently delete ${name}? This removes their account and can't be undone.`,
          )
        )
          return;
        start(async () => {
          const res = await deleteEmployee(employeeId);
          if (res?.ok) return done();
          // Super admin hit the history block — offer a permanent force delete.
          if (res?.canForce) {
            if (
              !window.confirm(
                `${name} has work history (shifts / timesheets / clock records).\n\n` +
                  `Permanently delete ${name}? Their pay and clock history is kept for the records but unlinked from them. This can't be undone.`,
              )
            )
              return;
            const forced = await deleteEmployee(employeeId, { force: true });
            if (forced?.error) {
              toast.error(forced.error);
              return;
            }
            return done();
          }
          if (res?.error) toast.error(res.error);
        });
      }}
    >
      {pending ? (
        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
      ) : (
        <Trash2 className="mr-1.5 h-3.5 w-3.5" />
      )}
      Delete person
    </Button>
  );
}

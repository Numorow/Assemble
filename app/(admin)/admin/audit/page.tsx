import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { listAuditLogs } from "@/lib/queries/audit";
import { formatAwstDate, formatAwstTime } from "@/lib/time/awst";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata = { title: "Audit log" };

const ENTITY_LABELS: Record<string, string> = {
  shifts: "Shift",
  events: "Event",
  employees: "Person",
  role_assignments: "Role",
  timesheets: "Timesheet",
  hitlists: "Hitlist",
  auth: "Auth",
};

const ACTION_STYLES: Record<string, string> = {
  INSERT: "bg-success/10 text-success",
  UPDATE: "bg-info/10 text-info",
  DELETE: "bg-destructive/10 text-destructive",
};

const actor = (l: { actor: { full_name: string | null; preferred_name: string | null } | null }) =>
  l.actor?.preferred_name || l.actor?.full_name || "System";

export default async function AuditPage() {
  const user = await getSessionUser();
  const isAdmin = !!user && user.roles.some((r) => r === "super_admin" || r === "admin");
  if (!isAdmin) redirect("/admin");

  const logs = await listAuditLogs(150);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Audit log</h1>
        <p className="text-sm text-muted-foreground">
          Every create, change and delete across shifts, events, people and roles.
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-44">When</TableHead>
              <TableHead>Who</TableHead>
              <TableHead>Entity</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Reference</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center text-sm text-muted-foreground">
                  No audit entries yet.
                </TableCell>
              </TableRow>
            )}
            {logs.map((l) => (
              <TableRow key={l.id}>
                <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                  {formatAwstDate(l.created_at)} · {formatAwstTime(l.created_at)}
                </TableCell>
                <TableCell className="text-sm font-medium">{actor(l)}</TableCell>
                <TableCell className="text-sm">
                  {l.entity_type ? (ENTITY_LABELS[l.entity_type] ?? l.entity_type) : "—"}
                </TableCell>
                <TableCell>
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                      ACTION_STYLES[l.action ?? ""] ?? "bg-muted text-muted-foreground"
                    }`}
                  >
                    {l.action ?? "—"}
                  </span>
                </TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {l.entity_id ? l.entity_id.slice(0, 8) : "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

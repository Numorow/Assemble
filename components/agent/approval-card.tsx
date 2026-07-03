"use client";

import { Check, Loader2, ShieldCheck, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export type ApprovalUi = {
  approvalId: string;
  toolUseId: string;
  name: string;
  input: unknown;
  status: "pending" | "deciding" | "executed" | "failed" | "cancelled";
  summary?: string;
};

type Row = { label: string; value: string };

function titleFor(name: string, input: Record<string, unknown>): string {
  switch (name) {
    case "create_event":
      return `Create event "${String(input.name ?? "")}"`;
    case "create_shifts": {
      const n = Array.isArray(input.shifts) ? input.shifts.length : 0;
      return `Create ${n} draft shift${n === 1 ? "" : "s"}`;
    }
    case "publish_shifts": {
      const n = Array.isArray(input.shift_ids) ? input.shift_ids.length : 0;
      return `Publish ${n} shift${n === 1 ? "" : "s"} to crew`;
    }
    case "email_admins":
      return "Email all admins";
    default:
      return name;
  }
}

function rowsFor(name: string, input: Record<string, unknown>): Row[] {
  if (name === "create_event") {
    const map: [string, unknown][] = [
      ["Client", input.client_name],
      ["Venue", input.venue_name],
      ["Address", input.address],
      ["Dates", [input.start_date, input.end_date].filter(Boolean).join(" → ")],
      ["Bump in", input.bump_in_at],
      ["Bump out", input.bump_out_at],
      ["Job #", input.job_number],
      ["Status", input.status],
      ["Notes", input.notes],
    ];
    return map
      .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== "")
      .map(([label, v]) => ({ label, value: String(v) }));
  }
  if (name === "publish_shifts") {
    return [{ label: "Effect", value: "Crew are notified and can accept/decline" }];
  }
  return [];
}

function local(dt: unknown): string {
  const s = String(dt ?? "");
  return s.replace("T", " ");
}

export function ApprovalCard({
  approval,
  disabled,
  onDecide,
}: {
  approval: ApprovalUi;
  disabled?: boolean;
  onDecide: (approvalId: string, approve: boolean) => void;
}) {
  const input = (approval.input ?? {}) as Record<string, unknown>;
  const decided = ["executed", "failed", "cancelled"].includes(approval.status);
  const shifts =
    approval.name === "create_shifts" && Array.isArray(input.shifts)
      ? (input.shifts as Record<string, unknown>[])
      : null;

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border shadow-sm",
        approval.status === "executed"
          ? "border-success/40"
          : approval.status === "failed"
            ? "border-destructive/40"
            : approval.status === "cancelled"
              ? "border-border"
              : "border-primary/50",
      )}
    >
      <div
        className={cn(
          "flex items-center gap-2 px-3 py-2",
          decided ? "bg-muted/50" : "bg-primary/10",
        )}
      >
        <ShieldCheck className="h-4 w-4 shrink-0 text-foreground" />
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">
          {titleFor(approval.name, input)}
        </p>
        {approval.status === "cancelled" && (
          <span className="text-xs text-muted-foreground">Cancelled</span>
        )}
      </div>

      <div className="space-y-2 bg-background px-3 py-2.5 text-sm">
        {rowsFor(approval.name, input).map((r) => (
          <div key={r.label} className="flex gap-2 text-xs">
            <span className="w-16 shrink-0 text-muted-foreground">{r.label}</span>
            <span className="min-w-0 break-words font-medium">{r.value}</span>
          </div>
        ))}

        {shifts && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-1 pr-2 font-medium">Start</th>
                  <th className="py-1 pr-2 font-medium">End</th>
                  <th className="py-1 pr-2 font-medium">Role</th>
                  <th className="py-1 font-medium">Crew</th>
                </tr>
              </thead>
              <tbody>
                {shifts.slice(0, 12).map((s, i) => (
                  <tr key={i} className="border-b border-border/50 last:border-0">
                    <td className="py-1 pr-2 whitespace-nowrap">{local(s.start_local)}</td>
                    <td className="py-1 pr-2 whitespace-nowrap">{local(s.end_local)}</td>
                    <td className="py-1 pr-2">{String(s.classification_name ?? "—")}</td>
                    <td className="py-1">{String(s.employee_name ?? "Open")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {shifts.length > 12 && (
              <p className="pt-1 text-[11px] text-muted-foreground">
                …and {shifts.length - 12} more
              </p>
            )}
          </div>
        )}

        {approval.name === "email_admins" && (
          <div className="space-y-1">
            <p className="text-xs">
              <span className="text-muted-foreground">Subject: </span>
              <span className="font-medium">[Kyro] {String(input.subject ?? "")}</span>
            </p>
            <div className="max-h-36 overflow-y-auto whitespace-pre-wrap rounded-md border bg-muted/40 p-2 text-xs">
              {String(input.body ?? "")}
            </div>
          </div>
        )}

        {approval.status === "pending" || approval.status === "deciding" ? (
          <div className="flex items-center gap-2 pt-1">
            <Button
              size="sm"
              className="h-8"
              disabled={disabled || approval.status === "deciding"}
              onClick={() => onDecide(approval.approvalId, true)}
            >
              {approval.status === "deciding" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              Confirm
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8"
              disabled={disabled || approval.status === "deciding"}
              onClick={() => onDecide(approval.approvalId, false)}
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </Button>
          </div>
        ) : (
          <p
            className={cn(
              "flex items-center gap-1.5 pt-0.5 text-xs font-medium",
              approval.status === "executed" && "text-success",
              approval.status === "failed" && "text-destructive",
              approval.status === "cancelled" && "text-muted-foreground",
            )}
          >
            {approval.status === "executed" ? (
              <Check className="h-3.5 w-3.5" />
            ) : approval.status === "failed" ? (
              <X className="h-3.5 w-3.5" />
            ) : null}
            {approval.summary ??
              (approval.status === "cancelled" ? "Cancelled" : "")}
          </p>
        )}
      </div>
    </div>
  );
}

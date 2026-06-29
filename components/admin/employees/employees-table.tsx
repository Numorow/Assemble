"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { EmployeeStatusBadge } from "./status-badge";
import {
  EMPLOYMENT_TYPE_LABELS,
  EMPLOYEE_STATUS_LABELS,
  EMPLOYEE_STATUSES,
  type EmployeeStatus,
} from "@/lib/constants/employees";
import type { EmployeeListItem } from "@/lib/queries/employees";

function nameOf(e: EmployeeListItem) {
  return (
    e.profile?.preferred_name ||
    e.profile?.full_name ||
    e.profile?.email ||
    "Unknown"
  );
}

function initialsOf(e: EmployeeListItem) {
  const base = e.profile?.full_name || e.profile?.email || "U";
  const parts = base.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function EmployeesTable({
  employees,
}: {
  employees: EmployeeListItem[];
}) {
  const router = useRouter();
  const [globalFilter, setGlobalFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | EmployeeStatus>(
    "all",
  );

  const data = useMemo(
    () =>
      statusFilter === "all"
        ? employees
        : employees.filter((e) => e.status === statusFilter),
    [employees, statusFilter],
  );

  const columns = useMemo<ColumnDef<EmployeeListItem>[]>(
    () => [
      {
        id: "name",
        header: "Name",
        cell: ({ row }) => {
          const e = row.original;
          return (
            <div className="flex items-center gap-3">
              <Avatar className="h-8 w-8">
                {e.profile?.avatar_url && (
                  <AvatarImage src={e.profile.avatar_url} alt={nameOf(e)} />
                )}
                <AvatarFallback className="text-xs">
                  {initialsOf(e)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <div className="truncate font-medium">{nameOf(e)}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {e.profile?.email ?? "—"}
                </div>
              </div>
            </div>
          );
        },
      },
      {
        id: "classification",
        header: "Classification",
        cell: ({ row }) => row.original.classification?.name ?? "—",
      },
      {
        id: "employment_type",
        header: "Type",
        cell: ({ row }) =>
          row.original.employment_type
            ? EMPLOYMENT_TYPE_LABELS[row.original.employment_type]
            : "—",
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => <EmployeeStatusBadge status={row.original.status} />,
      },
      {
        id: "onboarding",
        header: "Onboarding",
        cell: ({ row }) =>
          row.original.onboarding_complete ? (
            <span className="text-xs text-success">Complete</span>
          ) : (
            <span className="text-xs text-muted-foreground">Incomplete</span>
          ),
      },
    ],
    [],
  );

  const table = useReactTable({
    data,
    columns,
    state: { globalFilter },
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    globalFilterFn: (row, _columnId, value) => {
      const e = row.original;
      const hay =
        `${e.profile?.full_name ?? ""} ${e.profile?.preferred_name ?? ""} ${e.profile?.email ?? ""}`.toLowerCase();
      return hay.includes(String(value).toLowerCase());
    },
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or email…"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            className="pl-8"
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as "all" | EmployeeStatus)}
        >
          <SelectTrigger className="sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {EMPLOYEE_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {EMPLOYEE_STATUS_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((h) => (
                  <TableHead key={h.id}>
                    {h.isPlaceholder
                      ? null
                      : flexRender(
                          h.column.columnDef.header,
                          h.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  className="cursor-pointer"
                  onClick={() =>
                    router.push(`/admin/employees/${row.original.id}`)
                  }
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-32 text-center text-sm text-muted-foreground"
                >
                  No employees yet. Invite your first crew member.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <p className="text-xs text-muted-foreground">
        {table.getRowModel().rows.length} of {employees.length} employees
      </p>
    </div>
  );
}

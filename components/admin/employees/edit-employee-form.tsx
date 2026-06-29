"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateEmployeeDetails } from "@/app/(admin)/admin/employees/actions";
import {
  EMPLOYMENT_TYPES,
  EMPLOYMENT_TYPE_LABELS,
} from "@/lib/constants/employees";
import type { EmployeeDetail } from "@/lib/queries/employees";

export function EditEmployeeForm({
  employee,
  classifications,
}: {
  employee: EmployeeDetail;
  classifications: { id: string; name: string }[];
}) {
  const [pending, start] = useTransition();
  const [form, setForm] = useState({
    fullName: employee.profile?.full_name ?? "",
    preferredName: employee.profile?.preferred_name ?? "",
    mobile: employee.profile?.mobile ?? "",
    employmentType: employee.employment_type ?? "none",
    classificationId: employee.classification_id ?? "none",
    startDate: employee.start_date ?? "",
    emergencyContactName: employee.emergency_contact_name ?? "",
    emergencyContactPhone: employee.emergency_contact_phone ?? "",
    emergencyContactRelationship:
      employee.emergency_contact_relationship ?? "",
    internalNotes: employee.internal_notes ?? "",
  });

  function save(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await updateEmployeeDetails(employee.id, employee.profile_id, {
        fullName: form.fullName,
        preferredName: form.preferredName,
        mobile: form.mobile,
        employmentType:
          form.employmentType === "none" ? "" : (form.employmentType as never),
        classificationId:
          form.classificationId === "none" ? "" : form.classificationId,
        startDate: form.startDate,
        emergencyContactName: form.emergencyContactName,
        emergencyContactPhone: form.emergencyContactPhone,
        emergencyContactRelationship: form.emergencyContactRelationship,
        internalNotes: form.internalNotes,
      });
      if (res.error) toast.error(res.error);
      else toast.success("Employee updated");
    });
  }

  const inputCls =
    "flex min-h-16 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="fullName">Full name</Label>
          <Input
            id="fullName"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="preferredName">Preferred name</Label>
          <Input
            id="preferredName"
            value={form.preferredName}
            onChange={(e) =>
              setForm({ ...form, preferredName: e.target.value })
            }
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="mobile">Mobile</Label>
          <Input
            id="mobile"
            value={form.mobile}
            onChange={(e) => setForm({ ...form, mobile: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="startDate">Start date</Label>
          <Input
            id="startDate"
            type="date"
            value={form.startDate}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label>Employment type</Label>
          <Select
            value={form.employmentType}
            onValueChange={(v) => setForm({ ...form, employmentType: v })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Not set</SelectItem>
              {EMPLOYMENT_TYPES.map((t) => (
                <SelectItem key={t} value={t}>
                  {EMPLOYMENT_TYPE_LABELS[t]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Classification</Label>
          <Select
            value={form.classificationId}
            onValueChange={(v) => setForm({ ...form, classificationId: v })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Not set</SelectItem>
              {classifications.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="border-t pt-4">
        <p className="mb-3 text-sm font-medium">Emergency contact</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="ecn">Name</Label>
            <Input
              id="ecn"
              value={form.emergencyContactName}
              onChange={(e) =>
                setForm({ ...form, emergencyContactName: e.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ecp">Phone</Label>
            <Input
              id="ecp"
              value={form.emergencyContactPhone}
              onChange={(e) =>
                setForm({ ...form, emergencyContactPhone: e.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ecr">Relationship</Label>
            <Input
              id="ecr"
              value={form.emergencyContactRelationship}
              onChange={(e) =>
                setForm({
                  ...form,
                  emergencyContactRelationship: e.target.value,
                })
              }
            />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="notes">Internal notes</Label>
        <textarea
          id="notes"
          className={inputCls}
          value={form.internalNotes}
          onChange={(e) => setForm({ ...form, internalNotes: e.target.value })}
        />
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save changes
        </Button>
      </div>
    </form>
  );
}

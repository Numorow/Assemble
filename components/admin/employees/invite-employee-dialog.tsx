"use client";

import { useState } from "react";
import { UserPlus, Loader2, Copy, Check } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { inviteEmployee } from "@/app/(admin)/admin/employees/actions";
import {
  EMPLOYMENT_TYPES,
  EMPLOYMENT_TYPE_LABELS,
} from "@/lib/constants/employees";

const EMPTY = {
  email: "",
  fullName: "",
  mobile: "",
  employmentType: "none",
  classificationId: "none",
};

export function InviteEmployeeDialog({
  classifications,
}: {
  classifications: { id: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [link, setLink] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<
    { sent: true } | { sent: false; reason: string } | null
  >(null);
  const [copied, setCopied] = useState(false);

  function reset() {
    setForm(EMPTY);
    setLink(null);
    setEmailStatus(null);
    setCopied(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.email.trim() || !form.fullName.trim()) {
      toast.error("Name and email are required");
      return;
    }
    setLoading(true);
    const res = await inviteEmployee({
      email: form.email.trim(),
      fullName: form.fullName.trim(),
      mobile: form.mobile.trim(),
      employmentType:
        form.employmentType === "none" ? "" : (form.employmentType as never),
      classificationId:
        form.classificationId === "none" ? "" : form.classificationId,
    });
    setLoading(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    if (res.emailSent) {
      toast.success(`Invitation emailed to ${form.email.trim()}`);
      setEmailStatus({ sent: true });
    } else {
      toast.warning("Person added, but the invite email couldn't be sent");
      setEmailStatus({
        sent: false,
        reason: res.emailError ?? "Unknown email error",
      });
    }
    setLink(res.onboardingLink ?? null);
    if (!res.onboardingLink) {
      setOpen(false);
      reset();
    }
  }

  async function copyLink() {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopied(true);
    toast.success("Onboarding link copied");
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <UserPlus className="mr-2 h-4 w-4" />
          Add person
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        {link ? (
          <>
            <DialogHeader>
              <DialogTitle>
                {emailStatus?.sent ? "Invitation sent" : "Person added"}
              </DialogTitle>
              <DialogDescription>
                {emailStatus?.sent
                  ? `We've emailed ${form.fullName} their invitation with a secure setup link. You can also copy the link below as a backup (e.g. to send by text).`
                  : `Share this secure login link with ${form.fullName} so they can set a password and finish onboarding.`}
              </DialogDescription>
            </DialogHeader>
            {emailStatus && !emailStatus.sent && (
              <p className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground">
                The invite email couldn&apos;t be sent: {emailStatus.reason}
              </p>
            )}
            <div className="flex items-center gap-2">
              <Input readOnly value={link} className="text-xs" />
              <Button type="button" size="icon" variant="outline" onClick={copyLink}>
                {copied ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
            <DialogFooter>
              <Button
                onClick={() => {
                  setOpen(false);
                  reset();
                }}
              >
                Done
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={submit}>
            <DialogHeader>
              <DialogTitle>Add person</DialogTitle>
              <DialogDescription>
                Add a crew member. They&apos;ll be emailed an Assemble invitation
                with a secure link to set up their account.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full name</Label>
                <Input
                  id="fullName"
                  value={form.fullName}
                  onChange={(e) =>
                    setForm({ ...form, fullName: e.target.value })
                  }
                  required
                  disabled={loading}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                  disabled={loading}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="mobile">Mobile (optional)</Label>
                <Input
                  id="mobile"
                  type="tel"
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  disabled={loading}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Employment type</Label>
                  <Select
                    value={form.employmentType}
                    onValueChange={(v) =>
                      setForm({ ...form, employmentType: v })
                    }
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
                    onValueChange={(v) =>
                      setForm({ ...form, classificationId: v })
                    }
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
            </div>

            <DialogFooter>
              <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Add person
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

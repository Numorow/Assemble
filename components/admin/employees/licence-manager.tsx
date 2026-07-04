"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import {
  addLicence,
  deleteLicence,
  setLicenceVerified,
} from "@/app/(admin)/admin/employees/actions";

type Licence = {
  id: string;
  number: string | null;
  expiry_date: string | null;
  no_expiry: boolean;
  other_description: string | null;
  verified: boolean;
  licence_type: { name: string } | null;
  document: { id: string; storage_path: string } | null;
};

export function LicenceManager({
  employeeId,
  licences,
  licenceTypes,
}: {
  employeeId: string;
  licences: Licence[];
  licenceTypes: { id: string; name: string }[];
}) {
  const router = useRouter();
  const supabase = createClient();
  const [pending, start] = useTransition();
  const [adding, setAdding] = useState(false);
  const [typeId, setTypeId] = useState("");
  const [otherDesc, setOtherDesc] = useState("");
  const [number, setNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [noExpiry, setNoExpiry] = useState(false);

  const isOther = typeId === "other";

  const view = async (path: string) => {
    const { data, error } = await supabase.storage
      .from("documents")
      .createSignedUrl(path, 60);
    if (error || !data) {
      toast.error("Couldn't open document");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener");
  };

  const closeForm = () => {
    setAdding(false);
    setTypeId("");
    setOtherDesc("");
    setNumber("");
    setExpiry("");
    setNoExpiry(false);
  };

  const run = (
    fn: () => Promise<{ ok?: boolean; error?: string }>,
    msg: string,
    after?: () => void,
  ) =>
    start(async () => {
      const res = await fn();
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(msg);
      after?.();
      router.refresh();
    });

  const submit = () => {
    if (!typeId) {
      toast.error("Pick a licence type");
      return;
    }
    if (isOther && !otherDesc.trim()) {
      toast.error("Describe the licence or ticket");
      return;
    }
    run(
      () =>
        addLicence({
          employeeId,
          licenceTypeId: isOther ? undefined : typeId,
          otherDescription: isOther ? otherDesc.trim() : undefined,
          number,
          expiryDate: noExpiry ? undefined : expiry,
          noExpiry,
        }),
      "Licence added",
      closeForm,
    );
  };

  return (
    <div className="space-y-3 text-sm">
      {licences.length ? (
        <ul className="space-y-2">
          {licences.map((l) => (
            <li
              key={l.id}
              className="flex items-center justify-between gap-2 rounded-md border p-2"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">
                  {l.licence_type?.name ??
                    (l.other_description ? `Other — ${l.other_description}` : "Licence")}
                  {l.number ? ` · ${l.number}` : ""}
                </p>
                <p className="text-xs text-muted-foreground">
                  {l.no_expiry
                    ? "No expiry"
                    : l.expiry_date
                      ? `Expires ${formatDate(l.expiry_date)}`
                      : "Expiry not set"}
                  {" · "}
                  <span className={l.verified ? "text-success" : "text-warning"}>
                    {l.verified ? "Verified" : "Unverified"}
                  </span>
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {l.document && (
                  <Button
                    variant="ghost"
                    size="sm"
                    title="View document"
                    onClick={() => view(l.document!.storage_path)}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  title={l.verified ? "Mark unverified" : "Mark verified"}
                  onClick={() =>
                    run(
                      () => setLicenceVerified(l.id, !l.verified, employeeId),
                      l.verified ? "Marked unverified" : "Verified",
                    )
                  }
                >
                  <Check
                    className={cn("h-3.5 w-3.5", l.verified && "text-success")}
                  />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
                  disabled={pending}
                  title="Remove licence"
                  onClick={() => run(() => deleteLicence(l.id, employeeId), "Licence removed")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">No licences on file.</p>
      )}

      {adding ? (
        <div className="space-y-2 rounded-md border border-dashed p-3">
          <div className="space-y-1.5">
            <Label>Licence type</Label>
            <Select value={typeId} onValueChange={setTypeId} disabled={pending}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {licenceTypes.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
                <SelectItem value="other">Other…</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {isOther && (
            <div className="space-y-1.5">
              <Label htmlFor="lother">What is it?</Label>
              <Input
                id="lother"
                value={otherDesc}
                maxLength={120}
                disabled={pending}
                onChange={(e) => setOtherDesc(e.target.value)}
                placeholder="e.g. EWP Yellow Card"
              />
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label htmlFor="lnum">Number</Label>
              <Input
                id="lnum"
                value={number}
                maxLength={60}
                disabled={pending}
                onChange={(e) => setNumber(e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lexp">Expiry</Label>
              <Input
                id="lexp"
                type="date"
                value={noExpiry ? "" : expiry}
                disabled={pending || noExpiry}
                onChange={(e) => setExpiry(e.target.value)}
              />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-md border px-3 py-2">
            <Label htmlFor="lnoexp" className="cursor-pointer font-normal">
              No expiry
            </Label>
            <Switch
              id="lnoexp"
              checked={noExpiry}
              onCheckedChange={setNoExpiry}
              disabled={pending}
            />
          </div>
          <div className="flex gap-2">
            <Button size="sm" className="flex-1" disabled={pending} onClick={submit}>
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Add licence
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={closeForm}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => setAdding(true)}
        >
          <Plus className="mr-2 h-4 w-4" /> Add licence
        </Button>
      )}
    </div>
  );
}

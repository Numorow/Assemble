"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, ExternalLink, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { addMyLicence, deleteMyLicence } from "@/app/(employee)/app/actions";
import type { MyLicence } from "@/lib/queries/employee";

export function LicenceUploader({
  employeeId,
  licences,
  licenceTypes,
}: {
  employeeId: string;
  licences: MyLicence[];
  licenceTypes: { id: string; name: string }[];
}) {
  const router = useRouter();
  const supabase = createClient();
  const [pending, start] = useTransition();
  const [typeId, setTypeId] = useState("");
  const [otherDesc, setOtherDesc] = useState("");
  const [number, setNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [noExpiry, setNoExpiry] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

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

  const remove = (id: string) =>
    start(async () => {
      const res = await deleteMyLicence(id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Licence removed");
      router.refresh();
    });

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!typeId) {
      toast.error("Pick a licence type first");
      return;
    }
    if (isOther && !otherDesc.trim()) {
      toast.error("Describe the licence or ticket");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File too large (max 10MB)");
      return;
    }
    start(() => upload(file));
  };

  const upload = async (file: File) => {
    const safe = file.name.replace(/[^\w.-]+/g, "_");
    const path = `${employeeId}/${Date.now()}-${safe}`;
    const { error: upErr } = await supabase.storage
      .from("documents")
      .upload(path, file, { upsert: false });
    if (upErr) {
      toast.error(upErr.message);
      return;
    }

    const res = await addMyLicence({
      licenceTypeId: isOther ? undefined : typeId,
      otherDescription: isOther ? otherDesc.trim() : undefined,
      number,
      issuedDate: undefined,
      expiryDate: noExpiry ? undefined : expiry,
      noExpiry,
      storagePath: path,
      originalFilename: file.name,
      mimeType: file.type || undefined,
      sizeBytes: file.size,
    });
    if (res.error) {
      toast.error(res.error);
      await supabase.storage.from("documents").remove([path]);
      return;
    }

    toast.success("Licence added");
    setTypeId("");
    setOtherDesc("");
    setNumber("");
    setExpiry("");
    setNoExpiry(false);
    router.refresh();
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
                  <span className={cn(l.verified ? "text-success" : "text-warning")}>
                    {l.verified ? "Verified" : "Unverified"}
                  </span>
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {l.document && (
                  <button
                    type="button"
                    onClick={() => view(l.document!.storage_path)}
                    className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-label="View file"
                    title="View file"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                )}
                {!l.verified && (
                  <button
                    type="button"
                    onClick={() => remove(l.id)}
                    disabled={pending}
                    className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-50"
                    aria-label="Remove"
                    title="Remove"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">
          No licences on file. Add one below — an admin will verify it.
        </p>
      )}

      <div className="space-y-2 rounded-lg border border-dashed p-3">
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
            <Label htmlFor="my-lic-other">What is it?</Label>
            <Input
              id="my-lic-other"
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
            <Label htmlFor="my-lic-number">Number</Label>
            <Input
              id="my-lic-number"
              value={number}
              maxLength={60}
              disabled={pending}
              onChange={(e) => setNumber(e.target.value)}
              placeholder="Optional"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="my-lic-expiry">Expiry</Label>
            <Input
              id="my-lic-expiry"
              type="date"
              value={noExpiry ? "" : expiry}
              disabled={pending || noExpiry}
              onChange={(e) => setExpiry(e.target.value)}
            />
          </div>
        </div>
        <div className="flex items-center justify-between rounded-md border px-3 py-2">
          <Label htmlFor="my-lic-noexpiry" className="cursor-pointer">
            No expiry
          </Label>
          <Switch
            id="my-lic-noexpiry"
            checked={noExpiry}
            onCheckedChange={setNoExpiry}
            disabled={pending}
          />
        </div>

        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={onPick}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*,application/pdf"
          className="hidden"
          onChange={onPick}
        />
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            disabled={pending}
            onClick={() => cameraRef.current?.click()}
          >
            {pending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Camera className="mr-2 h-4 w-4" />
            )}
            Take Photo
          </Button>
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            disabled={pending}
            onClick={() => fileRef.current?.click()}
          >
            {pending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Upload className="mr-2 h-4 w-4" />
            )}
            Choose File
          </Button>
        </div>
      </div>
    </div>
  );
}

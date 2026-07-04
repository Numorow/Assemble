"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, ExternalLink, FileText, Loader2, Upload, X } from "lucide-react";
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
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/format";
import { DOCUMENT_KINDS, OTHER_KIND, displayKind } from "@/lib/constants/documents";
import type { EmployeeDocument } from "@/lib/queries/employee";

function fmtSize(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentManager({
  employeeId,
  documents,
}: {
  employeeId: string;
  documents: EmployeeDocument[];
}) {
  const [kind, setKind] = useState(DOCUMENT_KINDS[0]);
  const [otherDesc, setOtherDesc] = useState("");
  const [uploadingName, setUploadingName] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const supabase = createClient();

  const isOther = kind === OTHER_KIND;

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (isOther && !otherDesc.trim()) {
      toast.error("Describe the document first");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File too large (max 10MB)");
      return;
    }
    start(() => upload(file));
  };

  const upload = async (file: File) => {
    setUploadingName(file.name);
    try {
      const safe = file.name.replace(/[^\w.\-]+/g, "_");
      const path = `${employeeId}/${Date.now()}-${safe}`;
      const { error: upErr } = await supabase.storage
        .from("documents")
        .upload(path, file, { upsert: false });
      if (upErr) {
        toast.error(`Upload failed: ${upErr.message}`);
        return;
      }
      const { error: insErr } = await supabase.from("documents").insert({
        owner_employee_id: employeeId,
        kind: isOther ? `${OTHER_KIND}: ${otherDesc.trim()}` : kind,
        storage_path: path,
        original_filename: file.name,
        mime_type: file.type || null,
        size_bytes: file.size,
      });
      if (insErr) {
        toast.error(`Couldn't save the document: ${insErr.message}`);
        await supabase.storage.from("documents").remove([path]);
        return;
      }
      toast.success("Document uploaded");
      setOtherDesc("");
      router.refresh();
    } finally {
      setUploadingName(null);
    }
  };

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

  const remove = (doc: EmployeeDocument) =>
    start(async () => {
      const { error } = await supabase.from("documents").delete().eq("id", doc.id);
      if (error) {
        toast.error(error.message);
        return;
      }
      await supabase.storage.from("documents").remove([doc.storage_path]);
      toast.success("Document removed");
      router.refresh();
    });

  return (
    <div className="space-y-3">
      {documents.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No documents yet. Upload your ID, contract and other paperwork here.
        </p>
      )}

      {documents.map((d) => (
        <div key={d.id} className="flex items-center gap-3 rounded-lg border p-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-muted">
            <FileText className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{displayKind(d.kind)}</p>
            <p className="truncate text-xs text-muted-foreground">
              {d.original_filename}
              {d.size_bytes ? ` · ${fmtSize(d.size_bytes)}` : ""} · {formatDate(d.created_at)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => view(d.storage_path)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="View"
          >
            <ExternalLink className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => remove(d)}
            disabled={pending}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-50"
            aria-label="Remove"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}

      <div className="space-y-2 rounded-lg border border-dashed p-3">
        <div className="space-y-1.5">
          <Label>Document type</Label>
          <Select value={kind} onValueChange={setKind} disabled={pending}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DOCUMENT_KINDS.map((k) => (
                <SelectItem key={k} value={k}>
                  {k}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {isOther && (
          <div className="space-y-1.5">
            <Label htmlFor="doc-other">What is it?</Label>
            <Input
              id="doc-other"
              value={otherDesc}
              maxLength={120}
              disabled={pending}
              onChange={(e) => setOtherDesc(e.target.value)}
              placeholder="e.g. Visa grant notice"
            />
          </div>
        )}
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
          className="hidden"
          onChange={onPick}
          accept="image/*,application/pdf"
        />
        {uploadingName && (
          <p className="truncate text-xs text-muted-foreground">
            Uploading {uploadingName}…
          </p>
        )}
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
            Take photo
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
            Choose file
          </Button>
        </div>
      </div>
    </div>
  );
}

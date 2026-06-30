"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, Upload, ExternalLink, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
import type { EmployeeDocument } from "@/lib/queries/employee";

const DOCUMENT_KINDS = [
  "Identification",
  "Employment contract",
  "Bank details",
  "Superannuation",
  "Tax file declaration",
  "White Card",
  "High Risk Work Licence",
  "Forklift ticket",
  "Telehandler competency",
  "Working at Heights",
  "First Aid",
  "Other",
];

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
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const supabase = createClient();

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File too large (max 10MB)");
      return;
    }
    start(() => upload(file));
  };

  const upload = async (file: File) => {
    const safe = file.name.replace(/[^\w.\-]+/g, "_");
    const path = `${employeeId}/${Date.now()}-${safe}`;
    const { error: upErr } = await supabase.storage
      .from("documents")
      .upload(path, file, { upsert: false });
    if (upErr) {
      toast.error(upErr.message);
      return;
    }
    const { error: insErr } = await supabase.from("documents").insert({
      owner_employee_id: employeeId,
      kind,
      storage_path: path,
      original_filename: file.name,
      mime_type: file.type || null,
      size_bytes: file.size,
    });
    if (insErr) {
      toast.error(insErr.message);
      await supabase.storage.from("documents").remove([path]);
      return;
    }
    toast.success("Document uploaded");
    router.refresh();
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
          No documents yet. Upload your tickets, licences and certificates.
        </p>
      )}

      {documents.map((d) => (
        <div key={d.id} className="flex items-center gap-3 rounded-lg border p-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-muted">
            <FileText className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{d.kind ?? "Document"}</p>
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
          <Select value={kind} onValueChange={setKind}>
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
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={onPick}
          accept="image/*,application/pdf"
        />
        <Button
          variant="outline"
          className="w-full"
          disabled={pending}
          onClick={() => fileRef.current?.click()}
        >
          <Upload className="mr-2 h-4 w-4" />
          {pending ? "Uploading…" : "Upload document"}
        </Button>
      </div>
    </div>
  );
}

"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, FileText, Loader2, Trash2, Upload } from "lucide-react";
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
import {
  addEmployeeDocument,
  deleteEmployeeDocument,
} from "@/app/(admin)/admin/employees/actions";

type Doc = {
  id: string;
  kind: string | null;
  original_filename: string | null;
  storage_path: string;
  size_bytes: number | null;
  created_at: string;
};

function fmtSize(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Admin-side documents card: view what the crew member has uploaded, plus
 *  upload/delete on their behalf (storage RLS: is_admin() only). */
export function AdminDocumentManager({
  employeeId,
  documents,
  canUpload,
}: {
  employeeId: string;
  documents: Doc[];
  canUpload: boolean;
}) {
  const router = useRouter();
  const supabase = createClient();
  const [pending, start] = useTransition();
  const [kind, setKind] = useState(DOCUMENT_KINDS[0]);
  const [otherDesc, setOtherDesc] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const isOther = kind === OTHER_KIND;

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

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (isOther && !otherDesc.trim()) {
      toast.error("Describe the document");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File too large (max 10MB)");
      return;
    }
    start(async () => {
      const safe = file.name.replace(/[^\w.\-]+/g, "_");
      const path = `${employeeId}/${Date.now()}-${safe}`;
      const { error: upErr } = await supabase.storage
        .from("documents")
        .upload(path, file, { upsert: false });
      if (upErr) {
        toast.error(upErr.message);
        return;
      }
      const res = await addEmployeeDocument({
        employeeId,
        kind: isOther ? `${OTHER_KIND}: ${otherDesc.trim()}` : kind,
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
      toast.success("Document uploaded");
      setOtherDesc("");
      router.refresh();
    });
  };

  const remove = (doc: Doc) =>
    start(async () => {
      const res = await deleteEmployeeDocument(doc.id, employeeId);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Document removed");
      router.refresh();
    });

  return (
    <div className="space-y-2 text-sm">
      {documents.length ? (
        <ul className="space-y-2">
          {documents.map((d) => (
            <li key={d.id} className="flex items-center gap-2 rounded-md border p-2">
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{displayKind(d.kind)}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {d.original_filename}
                  {d.size_bytes ? ` · ${fmtSize(d.size_bytes)}` : ""} ·{" "}
                  {formatDate(d.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => view(d.storage_path)}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="View"
                title="View"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
              {canUpload && (
                <button
                  type="button"
                  onClick={() => remove(d)}
                  disabled={pending}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-50"
                  aria-label="Remove"
                  title="Remove"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">No documents uploaded.</p>
      )}

      {canUpload && (
        <div className="space-y-2 rounded-md border border-dashed p-2.5">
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
              <Label htmlFor="adm-doc-other">What is it?</Label>
              <Input
                id="adm-doc-other"
                value={otherDesc}
                maxLength={120}
                disabled={pending}
                onChange={(e) => setOtherDesc(e.target.value)}
                placeholder="e.g. Visa grant notice"
              />
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            onChange={onPick}
            accept="image/*,application/pdf"
          />
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            disabled={pending}
            onClick={() => fileRef.current?.click()}
          >
            {pending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Upload className="mr-2 h-4 w-4" />
            )}
            {pending ? "Uploading…" : "Upload document"}
          </Button>
        </div>
      )}
    </div>
  );
}

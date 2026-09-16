"use client";

import { useEffect, useState } from "react";
import { Loader2, PenLine, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteTaskPhoto, updateTaskPhoto } from "@/lib/actions/hitlists";
import { parseMarkup, type Markup } from "@/lib/markup/shapes";
import type { HitlistPhoto, HitlistTask } from "@/lib/queries/hitlists-shared";
import { PhotoMarkup, type MarkupResult } from "./photo-markup";
import { downloadPhoto, photoPath, removePhotos, uploadPhoto } from "./photo-upload";
import { formatWhen } from "./names";

export function PhotoViewer({
  photo,
  task,
  canWrite,
  onClose,
  onTaskChange,
}: {
  photo: HitlistPhoto | null;
  task: HitlistTask;
  canWrite: boolean;
  onClose: () => void;
  onTaskChange: (task: HitlistTask) => void;
}) {
  const [editing, setEditing] = useState<{ blob: Blob; markup: Markup | null } | null>(null);
  const [busy, setBusy] = useState<"loading" | "saving" | "deleting" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
    setEditing(null);
  }, [photo?.id]);

  useEffect(() => {
    if (!photo) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !editing) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [photo, editing, onClose]);

  if (!photo) return null;

  async function startEdit() {
    if (!photo) return;
    setBusy("loading");
    try {
      const blob = await downloadPhoto(photo.original_path ?? photo.storage_path);
      setEditing({ blob, markup: parseMarkup(photo.annotations) });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't load the photo");
    } finally {
      setBusy(null);
    }
  }

  async function saveEdit({ flattened, markup }: MarkupResult) {
    if (!photo) return;
    setBusy("saving");
    const marked = markup.strokes.length > 0;
    const originalPath = photo.original_path ?? photo.storage_path;
    const shownPath = marked ? photoPath(task, "-marked") : originalPath;
    try {
      if (marked) await uploadPhoto(shownPath, flattened);
      const res = await updateTaskPhoto(photo.id, {
        storagePath: shownPath,
        annotations: marked ? markup : null,
      });
      if (res.error || !res.task) {
        if (marked) await removePhotos([shownPath]);
        toast.error(res.error ?? "Couldn't save the markup");
        return;
      }
      onTaskChange(res.task);
      setEditing(null);
      toast.success("Markup saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't upload the photo");
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!photo) return;
    setBusy("deleting");
    const res = await deleteTaskPhoto(photo.id);
    setBusy(null);
    if (res.error || !res.task) {
      toast.error(res.error ?? "Couldn't delete the photo");
      return;
    }
    onTaskChange(res.task);
    onClose();
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex flex-col bg-black text-white"
        role="dialog"
        aria-modal="true"
        aria-label="Photo"
      >
        <div className="flex items-center justify-between px-3 pt-safe">
          <div className="flex h-14 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/10 hover:text-white"
              aria-label="Close"
              onClick={onClose}
              disabled={busy === "deleting"}
            >
              <X className="h-5 w-5" />
            </Button>
            <div className="text-sm">
              <div className="font-medium">{task.title}</div>
              <div className="text-xs text-white/60">
                {formatWhen(photo.created_at)}
                {photo.annotations ? " · marked up" : ""}
              </div>
            </div>
          </div>
          {canWrite && (
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                className="text-white hover:bg-white/10 hover:text-white"
                onClick={startEdit}
                disabled={!!busy}
              >
                {busy === "loading" ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <PenLine className="mr-1.5 h-4 w-4" />
                )}
                {photo.annotations ? "Edit markup" : "Mark up"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/10 hover:text-white"
                aria-label="Delete photo"
                onClick={() => setConfirmDelete(true)}
                disabled={!!busy}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        <div className="flex min-h-0 flex-1 items-center justify-center p-2">
          {photo.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photo.url}
              alt={photo.caption ?? task.title}
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <span className="text-sm text-white/60">Photo unavailable</span>
          )}
        </div>

        {photo.caption && (
          <p className="px-4 pb-2 text-center text-sm text-white/80">{photo.caption}</p>
        )}

        {confirmDelete && (
          <div className="mx-3 mb-3 flex items-center justify-between gap-2 rounded-lg bg-white/10 p-3 text-sm">
            <span>Delete this photo?</span>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="text-white hover:bg-white/10 hover:text-white"
                onClick={() => setConfirmDelete(false)}
              >
                Keep
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={remove}
                disabled={busy === "deleting"}
              >
                {busy === "deleting" && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                Delete
              </Button>
            </div>
          </div>
        )}
        <div className="pb-safe" />
      </div>

      {editing && (
        <PhotoMarkup
          image={editing.blob}
          initial={editing.markup}
          saving={busy === "saving"}
          onSave={saveEdit}
          onCancel={() => {
            if (busy !== "saving") setEditing(null);
          }}
        />
      )}
    </>
  );
}

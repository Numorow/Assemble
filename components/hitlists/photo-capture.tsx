"use client";

import { useRef, useState } from "react";
import { Camera, Image as ImageIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { addTaskPhoto } from "@/lib/actions/hitlists";
import { MAX_PHOTOS_PER_TASK, PHOTO_MAX_INPUT_BYTES } from "@/lib/constants/hitlists";
import { compressImage, type CompressedImage } from "@/lib/images/compress";
import type { HitlistTask } from "@/lib/queries/hitlists-shared";
import { PhotoMarkup, type MarkupResult } from "./photo-markup";
import { photoPath, removePhotos, uploadPhoto } from "./photo-upload";

/**
 * Camera / gallery buttons for a task. Flow: pick → compress on the phone →
 * mark up → upload the original and the flattened image → record the row.
 * The camera input is what Assemble already uses for licence photos; the
 * page's Permissions-Policy blocks getUserMedia but not this.
 */
export function PhotoCapture({
  task,
  onTaskChange,
  variant = "buttons",
}: {
  task: HitlistTask;
  onTaskChange: (task: HitlistTask) => void;
  variant?: "buttons" | "icon";
}) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [staged, setStaged] = useState<CompressedImage | null>(null);
  const [busy, setBusy] = useState<"preparing" | "uploading" | null>(null);
  const full = task.photos.length >= MAX_PHOTOS_PER_TASK;

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("That file isn't a photo.");
      return;
    }
    if (file.size > PHOTO_MAX_INPUT_BYTES) {
      toast.error("That photo is too large to use.");
      return;
    }
    setBusy("preparing");
    try {
      setStaged(await compressImage(file));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't read that photo.");
    } finally {
      setBusy(null);
    }
  }

  async function onSave({ flattened, markup }: MarkupResult) {
    if (!staged) return;
    setBusy("uploading");
    const originalPath = photoPath(task);
    const marked = markup.strokes.length > 0;
    const shownPath = marked ? photoPath(task, "-marked") : originalPath;
    try {
      await uploadPhoto(originalPath, staged.blob);
      if (marked) await uploadPhoto(shownPath, flattened);
      const res = await addTaskPhoto(task.id, {
        storagePath: shownPath,
        originalPath,
        annotations: marked ? markup : null,
        width: staged.width,
        height: staged.height,
      });
      if (res.error || !res.task) {
        await removePhotos(marked ? [originalPath, shownPath] : [originalPath]);
        toast.error(res.error ?? "Couldn't save the photo");
        return;
      }
      onTaskChange(res.task);
      setStaged(null);
      toast.success("Photo added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't upload the photo");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={onPick}
      />
      <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={onPick} />

      {variant === "icon" ? (
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-10 w-10 shrink-0"
          aria-label="Add a photo"
          disabled={!!busy || full}
          onClick={() => cameraRef.current?.click()}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
        </Button>
      ) : (
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!!busy || full}
            onClick={() => cameraRef.current?.click()}
          >
            {busy ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Camera className="mr-1.5 h-4 w-4" />
            )}
            {busy === "uploading" ? "Uploading" : busy === "preparing" ? "Preparing" : "Camera"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!!busy || full}
            onClick={() => galleryRef.current?.click()}
            aria-label="Choose from gallery"
          >
            <ImageIcon className="h-4 w-4" />
          </Button>
        </div>
      )}

      {staged && (
        <PhotoMarkup
          image={staged.blob}
          saving={busy === "uploading"}
          onSave={onSave}
          onCancel={() => {
            if (busy !== "uploading") setStaged(null);
          }}
        />
      )}
    </>
  );
}

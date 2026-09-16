"use client";

import type { HitlistPhoto } from "@/lib/queries/hitlists-shared";

/** Thumbnail grid for a task. Capture, markup and the viewer are wired in
 *  photo-capture.tsx / photo-markup.tsx / photo-viewer.tsx. */
export function TaskPhotoGrid({
  photos,
  onOpen,
}: {
  photos: HitlistPhoto[];
  onOpen: (photo: HitlistPhoto) => void;
}) {
  if (photos.length === 0) return null;
  return (
    <div className="grid grid-cols-3 gap-2">
      {photos.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onOpen(p)}
          className="aspect-square overflow-hidden rounded-lg border bg-muted"
          aria-label={p.caption ? `Open photo: ${p.caption}` : "Open photo"}
        >
          {p.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.url} alt={p.caption ?? ""} className="h-full w-full object-cover" />
          ) : (
            <span className="grid h-full w-full place-items-center text-xs text-muted-foreground">
              Photo
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

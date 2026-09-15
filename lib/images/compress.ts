import { PHOTO_JPEG_QUALITY, PHOTO_MAX_EDGE } from "@/lib/constants/hitlists";

// Browser-only. Resizes a phone photo down to PHOTO_MAX_EDGE on its longer
// side and re-encodes as JPEG so uploads stay a few hundred KB on site data.
// Decoding goes through an <img> element rather than createImageBitmap:
// browsers apply EXIF orientation on <img> decode, which older Safari does
// not do for createImageBitmap.

export type CompressedImage = { blob: Blob; width: number; height: number };

export const UNSUPPORTED_PHOTO_MESSAGE =
  "That photo format isn't supported. Take it with the camera or use a JPEG.";

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(UNSUPPORTED_PHOTO_MESSAGE));
    };
    img.src = url;
  });
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Couldn't encode the photo"))),
      type,
      quality,
    );
  });
}

export async function compressImage(
  file: Blob,
  opts: { maxEdge?: number; quality?: number } = {},
): Promise<CompressedImage> {
  const maxEdge = opts.maxEdge ?? PHOTO_MAX_EDGE;
  const quality = opts.quality ?? PHOTO_JPEG_QUALITY;
  const img = await loadImage(file);
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;
  if (!srcW || !srcH) throw new Error(UNSUPPORTED_PHOTO_MESSAGE);

  const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn't prepare the photo");
  // Photos are opaque; fill white so transparent PNGs don't go black in JPEG.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await toBlob(canvas, "image/jpeg", quality);
  return { blob, width, height };
}

/** Load a Blob as an image element (used by the markup editor). */
export async function blobToImage(file: Blob): Promise<HTMLImageElement> {
  return loadImage(file);
}

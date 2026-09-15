"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Circle,
  Loader2,
  PenLine,
  Square,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MARKUP_COLOURS } from "@/lib/constants/hitlists";
import { blobToImage } from "@/lib/images/compress";
import {
  defaultStrokeWidth,
  defaultTextSize,
  emptyMarkup,
  isDegenerate,
  renderStrokes,
  MARKUP_TEXT_MAX,
  type Markup,
  type MarkupTool,
  type Point,
  type Stroke,
} from "@/lib/markup/shapes";

const TOOLS: { tool: MarkupTool; label: string; icon: typeof PenLine }[] = [
  { tool: "pen", label: "Pen", icon: PenLine },
  { tool: "arrow", label: "Arrow", icon: ArrowUpRight },
  { tool: "rect", label: "Box", icon: Square },
  { tool: "ellipse", label: "Circle", icon: Circle },
  { tool: "text", label: "Text", icon: Type },
];

export type MarkupResult = { flattened: Blob; markup: Markup };

/**
 * Full-screen photo annotator. Draws on a canvas whose backing size is the
 * photo's own pixels (so strokes are stored in image coordinates and the
 * flattened export is exact); the element is CSS-scaled to fit the screen.
 * Pointer events cover touch, pen and mouse.
 */
export function PhotoMarkup({
  image,
  initial,
  saving,
  onSave,
  onCancel,
}: {
  image: Blob;
  initial?: Markup | null;
  saving: boolean;
  onSave: (result: MarkupResult) => void;
  onCancel: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [fit, setFit] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [strokes, setStrokes] = useState<Stroke[]>(initial?.strokes ?? []);
  const [current, setCurrent] = useState<Stroke | null>(null);
  const [tool, setTool] = useState<MarkupTool>("arrow");
  const [color, setColor] = useState<string>(MARKUP_COLOURS[0].hex);
  const [textAt, setTextAt] = useState<Point | null>(null);
  const [textDraft, setTextDraft] = useState("");
  const drawingRef = useRef(false);

  const strokeWidth = size ? defaultStrokeWidth(size.w, size.h) : 6;

  // Decode the photo once.
  useEffect(() => {
    let cancelled = false;
    blobToImage(image)
      .then((img) => {
        if (cancelled) return;
        imgRef.current = img;
        setSize({ w: img.naturalWidth, h: img.naturalHeight });
      })
      .catch((err: Error) => {
        toast.error(err.message);
        onCancel();
      });
    return () => {
      cancelled = true;
    };
  }, [image, onCancel]);

  // Fit the canvas element inside the frame, keeping the aspect ratio.
  useEffect(() => {
    if (!size || !frameRef.current) return;
    const el = frameRef.current;
    const update = () => {
      const scale = Math.min(el.clientWidth / size.w, el.clientHeight / size.h, 1.5);
      setFit({ w: Math.floor(size.w * scale), h: Math.floor(size.h * scale) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size]);

  // Repaint whenever strokes change.
  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || !size) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, size.w, size.h);
    ctx.drawImage(img, 0, 0, size.w, size.h);
    renderStrokes(ctx, current ? [...strokes, current] : strokes);
  }, [strokes, current, size]);

  useEffect(() => {
    paint();
  }, [paint, fit]);

  const toImagePoint = useCallback(
    (e: { clientX: number; clientY: number }): Point | null => {
      const canvas = canvasRef.current;
      if (!canvas || !size) return null;
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * size.w;
      const y = ((e.clientY - rect.top) / rect.height) * size.h;
      return {
        x: Math.max(0, Math.min(size.w, x)),
        y: Math.max(0, Math.min(size.h, y)),
      };
    },
    [size],
  );

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (saving || textAt) return;
    const p = toImagePoint(e);
    if (!p) return;
    if (tool === "text") {
      setTextAt(p);
      setTextDraft("");
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    setCurrent(
      tool === "pen"
        ? { tool, color, width: strokeWidth, points: [p] }
        : { tool, color, width: strokeWidth, from: p, to: p },
    );
  }

  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const p = toImagePoint(e);
    if (!p) return;
    setCurrent((cur) => {
      if (!cur) return cur;
      if (cur.tool === "pen") {
        const last = cur.points[cur.points.length - 1];
        if (Math.hypot(p.x - last.x, p.y - last.y) < 2) return cur;
        return { ...cur, points: [...cur.points, p] };
      }
      if (cur.tool === "text") return cur;
      return { ...cur, to: p };
    });
  }

  function onPointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // already released
    }
    setCurrent((cur) => {
      if (cur && !isDegenerate(cur)) setStrokes((s) => [...s, cur]);
      return null;
    });
  }

  function commitText() {
    const text = textDraft.trim().slice(0, MARKUP_TEXT_MAX);
    if (textAt && text) {
      setStrokes((s) => [
        ...s,
        { tool: "text", color, size: defaultTextSize(strokeWidth), at: textAt, text },
      ]);
    }
    setTextAt(null);
    setTextDraft("");
  }

  async function save() {
    const img = imgRef.current;
    if (!img || !size) return;
    const out = document.createElement("canvas");
    out.width = size.w;
    out.height = size.h;
    const ctx = out.getContext("2d");
    if (!ctx) {
      toast.error("Couldn't prepare the photo");
      return;
    }
    ctx.drawImage(img, 0, 0, size.w, size.h);
    renderStrokes(ctx, strokes);
    const flattened = await new Promise<Blob | null>((resolve) =>
      out.toBlob(resolve, "image/jpeg", 0.85),
    );
    if (!flattened) {
      toast.error("Couldn't save the photo");
      return;
    }
    onSave({ flattened, markup: strokes.length ? { v: 1, strokes } : emptyMarkup() });
  }

  const textStyle = useMemo(() => {
    if (!textAt || !size || !fit.w) return undefined;
    return {
      left: `${(textAt.x / size.w) * fit.w}px`,
      top: `${(textAt.y / size.h) * fit.h}px`,
    };
  }, [textAt, size, fit]);

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-black text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Mark up photo"
    >
      <div className="flex items-center justify-between gap-2 px-3 pt-safe">
        <div className="flex h-14 items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/10 hover:text-white"
            aria-label="Cancel"
            onClick={onCancel}
            disabled={saving}
          >
            <X className="h-5 w-5" />
          </Button>
          <span className="text-sm font-medium">Mark up</span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/10 hover:text-white disabled:opacity-40"
            aria-label="Undo"
            disabled={saving || strokes.length === 0}
            onClick={() => setStrokes((s) => s.slice(0, -1))}
          >
            <Undo2 className="h-5 w-5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="text-white hover:bg-white/10 hover:text-white disabled:opacity-40"
            disabled={saving || strokes.length === 0}
            onClick={() => setStrokes([])}
          >
            Clear
          </Button>
          <Button type="button" onClick={save} disabled={saving || !size} className="ml-1">
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {strokes.length ? "Save" : "Save without markup"}
          </Button>
        </div>
      </div>

      <div
        ref={frameRef}
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-2"
      >
        {!size && <Loader2 className="h-6 w-6 animate-spin text-white/70" />}
        {size && (
          <div className="relative" style={{ width: fit.w, height: fit.h }}>
            <canvas
              ref={canvasRef}
              width={size.w}
              height={size.h}
              style={{ width: fit.w, height: fit.h, touchAction: "none" }}
              className={cn("block select-none rounded-sm", saving && "opacity-70")}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            />
            {textAt && textStyle && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  commitText();
                }}
                className="absolute flex items-center gap-1"
                style={textStyle}
              >
                <input
                  autoFocus
                  value={textDraft}
                  maxLength={MARKUP_TEXT_MAX}
                  onChange={(e) => setTextDraft(e.target.value)}
                  onBlur={commitText}
                  placeholder="Label"
                  className="h-9 w-40 rounded-md border border-white/40 bg-black/70 px-2 text-base text-white outline-none"
                  style={{ color }}
                />
              </form>
            )}
          </div>
        )}
      </div>

      <div className="space-y-2 px-3 pb-safe pt-2">
        <div className="flex items-center justify-center gap-2">
          {MARKUP_COLOURS.map((c) => (
            <button
              key={c.hex}
              type="button"
              aria-label={c.name}
              aria-pressed={color === c.hex}
              onClick={() => setColor(c.hex)}
              className={cn(
                "h-8 w-8 rounded-full border-2 transition-transform",
                color === c.hex ? "scale-110 border-white" : "border-white/30",
              )}
              style={{ backgroundColor: c.hex }}
            />
          ))}
        </div>
        <div className="mb-2 grid grid-cols-5 gap-1">
          {TOOLS.map(({ tool: t, label, icon: Icon }) => (
            <button
              key={t}
              type="button"
              aria-pressed={tool === t}
              onClick={() => setTool(t)}
              className={cn(
                "flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium",
                tool === t ? "bg-white text-black" : "bg-white/10 text-white",
              )}
            >
              <Icon className="h-5 w-5" />
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

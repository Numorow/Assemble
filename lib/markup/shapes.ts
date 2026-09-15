import { z } from "zod";

// Photo markup: a list of strokes in image-pixel coordinates. Stored as JSON
// on hitlist_task_photos.annotations so a photo's markup can be re-edited;
// the flattened JPEG the app displays is rendered from the original photo
// plus these strokes (renderStrokes). Pure module — no DOM types leak in
// except the CanvasRenderingContext2D parameter, so it is unit-testable.

export type Point = { x: number; y: number };

export type MarkupTool = "pen" | "arrow" | "rect" | "ellipse" | "text";

export type Stroke =
  | { tool: "pen"; color: string; width: number; points: Point[] }
  | { tool: "arrow"; color: string; width: number; from: Point; to: Point }
  | { tool: "rect"; color: string; width: number; from: Point; to: Point }
  | { tool: "ellipse"; color: string; width: number; from: Point; to: Point }
  | { tool: "text"; color: string; size: number; at: Point; text: string };

export type Markup = { v: 1; strokes: Stroke[] };

export const MARKUP_MAX_STROKES = 500;
export const MARKUP_MAX_POINTS = 5000;
export const MARKUP_TEXT_MAX = 120;

const point = z.object({ x: z.number().finite(), y: z.number().finite() });
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const width = z.number().finite().min(0.5).max(200);

const strokeSchema = z.discriminatedUnion("tool", [
  z.object({
    tool: z.literal("pen"),
    color,
    width,
    points: z.array(point).min(1).max(MARKUP_MAX_POINTS),
  }),
  z.object({ tool: z.literal("arrow"), color, width, from: point, to: point }),
  z.object({ tool: z.literal("rect"), color, width, from: point, to: point }),
  z.object({ tool: z.literal("ellipse"), color, width, from: point, to: point }),
  z.object({
    tool: z.literal("text"),
    color,
    size: z.number().finite().min(4).max(400),
    at: point,
    text: z.string().min(1).max(MARKUP_TEXT_MAX),
  }),
]);

export const markupSchema = z.object({
  v: z.literal(1),
  strokes: z.array(strokeSchema).max(MARKUP_MAX_STROKES),
});

export function emptyMarkup(): Markup {
  return { v: 1, strokes: [] };
}

/** Parse untrusted JSON (from the DB or a client) into a Markup, or null. */
export function parseMarkup(input: unknown): Markup | null {
  const parsed = markupSchema.safeParse(input);
  return parsed.success ? (parsed.data as Markup) : null;
}

export function serializeMarkup(markup: Markup): string {
  return JSON.stringify(markup);
}

/** Stroke width that reads well on a photo regardless of its resolution:
 *  1.5% of the shorter edge, never thinner than 3px. */
export function defaultStrokeWidth(imageWidth: number, imageHeight: number): number {
  return Math.max(3, Math.round(Math.min(imageWidth, imageHeight) * 0.015));
}

/** Text size to match a stroke width. */
export function defaultTextSize(strokeWidth: number): number {
  return Math.round(strokeWidth * 5);
}

/** Tip plus the two barb points of an arrow head. The head scales with the
 *  stroke width and is clamped so short arrows still get a visible head. */
export function arrowHead(from: Point, to: Point, width: number): [Point, Point, Point] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  const headLen = Math.max(width * 3, Math.min(len * 0.35, width * 6));
  const angle = len === 0 ? 0 : Math.atan2(dy, dx);
  const spread = Math.PI / 7;
  const left = {
    x: to.x - headLen * Math.cos(angle - spread),
    y: to.y - headLen * Math.sin(angle - spread),
  };
  const right = {
    x: to.x - headLen * Math.cos(angle + spread),
    y: to.y - headLen * Math.sin(angle + spread),
  };
  return [to, left, right];
}

export type Bounds = { minX: number; minY: number; maxX: number; maxY: number };

export function strokeBounds(stroke: Stroke): Bounds {
  if (stroke.tool === "pen") {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of stroke.points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return { minX, minY, maxX, maxY };
  }
  if (stroke.tool === "text") {
    // Approximate: monospace-ish 0.6em per character, one line.
    const w = stroke.text.length * stroke.size * 0.6;
    return {
      minX: stroke.at.x,
      minY: stroke.at.y - stroke.size,
      maxX: stroke.at.x + w,
      maxY: stroke.at.y,
    };
  }
  return {
    minX: Math.min(stroke.from.x, stroke.to.x),
    minY: Math.min(stroke.from.y, stroke.to.y),
    maxX: Math.max(stroke.from.x, stroke.to.x),
    maxY: Math.max(stroke.from.y, stroke.to.y),
  };
}

/** True when the stroke is too small to mean anything (a stray tap). */
export function isDegenerate(stroke: Stroke): boolean {
  if (stroke.tool === "text") return stroke.text.trim().length === 0;
  if (stroke.tool === "pen") return stroke.points.length < 2;
  const b = strokeBounds(stroke);
  return b.maxX - b.minX < 2 && b.maxY - b.minY < 2;
}

/** Draws strokes onto a 2D context whose coordinate space is image pixels.
 *  Callers are responsible for having drawn the photo first. */
export function renderStrokes(ctx: CanvasRenderingContext2D, strokes: Stroke[]): void {
  for (const s of strokes) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;

    if (s.tool === "pen") {
      ctx.lineWidth = s.width;
      ctx.beginPath();
      s.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      if (s.points.length === 1) ctx.lineTo(s.points[0].x + 0.01, s.points[0].y);
      ctx.stroke();
    } else if (s.tool === "arrow") {
      ctx.lineWidth = s.width;
      const [tip, left, right] = arrowHead(s.from, s.to, s.width);
      // Shaft stops short of the tip so the head's point stays sharp.
      const shaftEnd = {
        x: (left.x + right.x) / 2,
        y: (left.y + right.y) / 2,
      };
      ctx.beginPath();
      ctx.moveTo(s.from.x, s.from.y);
      ctx.lineTo(shaftEnd.x, shaftEnd.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(left.x, left.y);
      ctx.lineTo(right.x, right.y);
      ctx.closePath();
      ctx.fill();
    } else if (s.tool === "rect") {
      ctx.lineWidth = s.width;
      const b = strokeBounds(s);
      ctx.strokeRect(b.minX, b.minY, b.maxX - b.minX, b.maxY - b.minY);
    } else if (s.tool === "ellipse") {
      ctx.lineWidth = s.width;
      const b = strokeBounds(s);
      const rx = (b.maxX - b.minX) / 2;
      const ry = (b.maxY - b.minY) / 2;
      ctx.beginPath();
      ctx.ellipse(b.minX + rx, b.minY + ry, Math.max(rx, 0.5), Math.max(ry, 0.5), 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (s.tool === "text") {
      ctx.font = `700 ${s.size}px Inter, system-ui, sans-serif`;
      ctx.textBaseline = "alphabetic";
      // Dark halo so the label reads on any background.
      ctx.lineWidth = Math.max(2, s.size / 8);
      ctx.strokeStyle = "rgba(0,0,0,0.85)";
      ctx.strokeText(s.text, s.at.x, s.at.y);
      ctx.fillText(s.text, s.at.x, s.at.y);
    }
    ctx.restore();
  }
}

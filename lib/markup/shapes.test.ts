import { test } from "node:test";
import assert from "node:assert/strict";
import {
  arrowHead,
  defaultStrokeWidth,
  isDegenerate,
  parseMarkup,
  serializeMarkup,
  strokeBounds,
  type Markup,
} from "./shapes";

test("markup round-trips through serialize/parse", () => {
  const m: Markup = {
    v: 1,
    strokes: [
      { tool: "pen", color: "#EF4444", width: 6, points: [{ x: 1, y: 2 }, { x: 3, y: 4 }] },
      { tool: "arrow", color: "#FCD700", width: 6, from: { x: 0, y: 0 }, to: { x: 100, y: 0 } },
      { tool: "rect", color: "#FFFFFF", width: 4, from: { x: 10, y: 10 }, to: { x: 50, y: 40 } },
      { tool: "ellipse", color: "#1E1C1A", width: 4, from: { x: 10, y: 10 }, to: { x: 50, y: 40 } },
      { tool: "text", color: "#EF4444", size: 32, at: { x: 5, y: 40 }, text: "Fix this" },
    ],
  };
  assert.deepEqual(parseMarkup(JSON.parse(serializeMarkup(m))), m);
});

test("parseMarkup rejects junk and unsafe values", () => {
  assert.equal(parseMarkup(null), null);
  assert.equal(parseMarkup({ v: 2, strokes: [] }), null);
  assert.equal(parseMarkup({ v: 1, strokes: [{ tool: "laser", color: "#000000" }] }), null);
  assert.equal(
    parseMarkup({ v: 1, strokes: [{ tool: "pen", color: "red", width: 4, points: [{ x: 0, y: 0 }] }] }),
    null,
    "colour must be a hex value",
  );
  assert.equal(
    parseMarkup({ v: 1, strokes: [{ tool: "text", color: "#000000", size: 20, at: { x: 0, y: 0 }, text: "" }] }),
    null,
    "empty text is rejected",
  );
  assert.deepEqual(parseMarkup({ v: 1, strokes: [] }), { v: 1, strokes: [] });
});

test("arrowHead points backwards from the tip along the shaft", () => {
  const [tip, left, right] = arrowHead({ x: 0, y: 0 }, { x: 100, y: 0 }, 5);
  assert.deepEqual(tip, { x: 100, y: 0 });
  assert.ok(left.x < 100 && right.x < 100, "barbs sit behind the tip");
  assert.ok(Math.abs(left.y + right.y) < 1e-9, "barbs are symmetric about the shaft");
  assert.ok(Math.abs(left.x - right.x) < 1e-9);
});

test("arrowHead keeps a visible head on a very short arrow", () => {
  const [tip, left] = arrowHead({ x: 0, y: 0 }, { x: 4, y: 0 }, 6);
  const headLen = Math.hypot(tip.x - left.x, tip.y - left.y);
  assert.ok(headLen >= 6 * 3 - 1e-9, `head length ${headLen} should be at least 3x the width`);
});

test("strokeBounds normalises reversed drags", () => {
  assert.deepEqual(
    strokeBounds({ tool: "rect", color: "#000000", width: 2, from: { x: 50, y: 40 }, to: { x: 10, y: 10 } }),
    { minX: 10, minY: 10, maxX: 50, maxY: 40 },
  );
  assert.deepEqual(
    strokeBounds({ tool: "pen", color: "#000000", width: 2, points: [{ x: 5, y: 9 }, { x: 1, y: 3 }] }),
    { minX: 1, minY: 3, maxX: 5, maxY: 9 },
  );
});

test("isDegenerate catches stray taps but not real marks", () => {
  assert.equal(isDegenerate({ tool: "rect", color: "#000000", width: 2, from: { x: 5, y: 5 }, to: { x: 6, y: 6 } }), true);
  assert.equal(isDegenerate({ tool: "rect", color: "#000000", width: 2, from: { x: 5, y: 5 }, to: { x: 60, y: 6 } }), false);
  assert.equal(isDegenerate({ tool: "pen", color: "#000000", width: 2, points: [{ x: 5, y: 5 }] }), true);
  assert.equal(isDegenerate({ tool: "text", color: "#000000", size: 20, at: { x: 0, y: 0 }, text: "   " }), true);
});

test("defaultStrokeWidth scales with the shorter edge and never drops below 3", () => {
  assert.equal(defaultStrokeWidth(1600, 1200), 18);
  assert.equal(defaultStrokeWidth(100, 100), 3);
});

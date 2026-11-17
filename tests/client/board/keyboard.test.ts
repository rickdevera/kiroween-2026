/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { CURSOR_STEP_PX, isFireKey, moveCursor } from "../../../src/client/board/keyboard.js";

describe("keyboard control (R8.2)", () => {
  it("arrow keys move the crosshair by one step", () => {
    const c = { x: 100, y: 100 };
    expect(moveCursor(c, "ArrowLeft", 1280, 640)).toEqual({ x: 100 - CURSOR_STEP_PX, y: 100 });
    expect(moveCursor(c, "ArrowRight", 1280, 640)).toEqual({ x: 100 + CURSOR_STEP_PX, y: 100 });
    expect(moveCursor(c, "ArrowUp", 1280, 640)).toEqual({ x: 100, y: 100 - CURSOR_STEP_PX });
    expect(moveCursor(c, "ArrowDown", 1280, 640)).toEqual({ x: 100, y: 100 + CURSOR_STEP_PX });
  });
  it("other keys do not move it", () => {
    expect(moveCursor({ x: 1, y: 1 }, "a", 10, 10)).toBeUndefined();
  });
  it("never leaves the canvas", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1280 }),
        fc.integer({ min: 0, max: 640 }),
        fc.constantFrom("ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"),
        (x, y, key) => {
          const p = moveCursor({ x, y }, key, 1280, 640);
          expect(p!.x).toBeGreaterThanOrEqual(0);
          expect(p!.x).toBeLessThanOrEqual(1280);
          expect(p!.y).toBeGreaterThanOrEqual(0);
          expect(p!.y).toBeLessThanOrEqual(640);
        },
      ),
    );
  });
  it("Space and Enter fire; nothing else does", () => {
    expect(isFireKey(" ")).toBe(true);
    expect(isFireKey("Enter")).toBe(true);
    expect(isFireKey("ArrowUp")).toBe(false);
  });
});

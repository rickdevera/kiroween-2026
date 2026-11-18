/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import {
  clampToCanvas,
  crosshairLook,
  crosshairSource,
  cursorAfterKey,
  lockOn,
  lockPulse,
} from "../../../src/client/board/crosshair.js";
import { findHit, HITBOX_RADIUS_PX } from "../../../src/client/board/defense.js";
import { CURSOR_STEP_PX } from "../../../src/client/board/keyboard.js";

const none = { pointerOverMap: false, pointerOverUi: false, canvasFocused: false };

describe("crosshairSource (R5.6)", () => {
  it("the pointer wins while over the map, focused or not", () => {
    expect(crosshairSource({ ...none, pointerOverMap: true })).toBe("pointer");
    expect(crosshairSource({ ...none, pointerOverMap: true, canvasFocused: true })).toBe("pointer");
  });
  it("is hidden over the HUD, drawer and controls, even with canvas focus", () => {
    expect(crosshairSource({ ...none, pointerOverUi: true })).toBe("none");
    expect(crosshairSource({ ...none, pointerOverUi: true, canvasFocused: true })).toBe("none");
  });
  it("the keyboard controls it when focused with no pointer on the page", () => {
    expect(crosshairSource({ ...none, canvasFocused: true })).toBe("keyboard");
  });
  it("is hidden with no pointer and no focus", () => {
    expect(crosshairSource(none)).toBe("none");
  });
});

describe("cursorAfterKey (R5.7, R8.2)", () => {
  it("arrow keys move it when the pointer is not over the map", () => {
    expect(
      cursorAfterKey({ ...none, canvasFocused: true }, { x: 100, y: 100 }, "ArrowRight", 1280, 640),
    ).toEqual({
      x: 100 + CURSOR_STEP_PX,
      y: 100,
    });
  });
  it("arrow keys do nothing while the pointer is over the map", () => {
    expect(
      cursorAfterKey(
        { ...none, pointerOverMap: true },
        { x: 100, y: 100 },
        "ArrowRight",
        1280,
        640,
      ),
    ).toBeUndefined();
  });
  it("other keys do not move it", () => {
    expect(cursorAfterKey(none, { x: 1, y: 1 }, "a", 100, 100)).toBeUndefined();
  });
  it("the result is always inside the canvas", () => {
    fc.assert(
      fc.property(
        fc.double({ min: -5000, max: 5000, noNaN: false }),
        fc.double({ min: -5000, max: 5000, noNaN: false }),
        fc.constantFrom("ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"),
        (x, y, key) => {
          const p = cursorAfterKey(none, { x, y }, key, 1280, 640)!;
          expect(p.x).toBeGreaterThanOrEqual(0);
          expect(p.x).toBeLessThanOrEqual(1280);
          expect(p.y).toBeGreaterThanOrEqual(0);
          expect(p.y).toBeLessThanOrEqual(640);
        },
      ),
    );
  });
});

describe("clampToCanvas", () => {
  it("sends a non-finite point to the center", () => {
    expect(clampToCanvas({ x: NaN, y: Infinity }, 100, 50)).toEqual({ x: 50, y: 25 });
  });
  it("always lands inside the canvas", () => {
    fc.assert(
      fc.property(fc.double(), fc.double(), (x, y) => {
        const p = clampToCanvas({ x, y }, 1280, 640);
        return p.x >= 0 && p.x <= 1280 && p.y >= 0 && p.y <= 640;
      }),
    );
  });
});

describe("lockOn (R5.6)", () => {
  it("locks at the hitbox edge and not beyond", () => {
    expect(lockOn({ x: 0, y: 0 }, [{ x: HITBOX_RADIUS_PX, y: 0 }])).toBe(true);
    expect(lockOn({ x: 0, y: 0 }, [{ x: HITBOX_RADIUS_PX + 0.01, y: 0 }])).toBe(false);
  });
  it("does not lock with no zombies", () => {
    expect(lockOn({ x: 0, y: 0 }, [])).toBe(false);
  });
  it("locks if and only if findHit finds a target", () => {
    const pt = fc.record({
      x: fc.integer({ min: 0, max: 200 }),
      y: fc.integer({ min: 0, max: 200 }),
    });
    fc.assert(
      fc.property(
        pt,
        fc.array(pt, { maxLength: 8 }),
        (c, zs) => lockOn(c, zs) === findHit(c, zs) >= 0,
      ),
    );
  });
});

describe("crosshair look (R5.6, R8.2)", () => {
  it("lock-on differs in shape and brightness, not color alone", () => {
    const n = crosshairLook(false);
    const l = crosshairLook(true);
    expect(l.shape).not.toBe(n.shape);
    expect(l.alpha).toBeGreaterThan(n.alpha);
    expect(l.centerDot).toBe(true);
    expect(n.centerDot).toBe(false);
  });
  it("is static under reduced motion", () => {
    for (const t of [0, 50, 1234, 99999]) expect(lockPulse(t, true)).toBe(1);
  });
  it("pulses without reduced motion", () => {
    const vals = new Set([0, 100, 200, 300, 400].map((t) => lockPulse(t, false)));
    expect(vals.size).toBeGreaterThan(1);
  });
});

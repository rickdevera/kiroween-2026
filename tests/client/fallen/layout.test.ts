/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { fallenTop, unionBox } from "../../../src/client/fallen/layout.js";
import { CLEAR_PX, EDGE_PX, popoverMaxWidth } from "../../../src/client/settings/info.js";
import type { Box } from "../../../src/client/settings/info.js";

const box = (left: number, width: number, top: number, height: number): Box => ({
  left,
  right: left + width,
  top,
  bottom: top + height,
});
const overlaps = (a: Box, b: Box): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

describe("Whacked! panel placement (R12.6, R8.29)", () => {
  it("centers the panel vertically between the HUD and the legend", () => {
    const hud = box(12, 200, 12, 24); // bottom 36
    const legend = box(12, 180, 700, 52); // top 700
    const top = fallenTop(800, { width: 100, height: 300 }, hud, legend, []);
    expect(top).toBe(36 + (700 - 36 - 300) / 2);
  });
  it("hides the panel when the space between the HUD and the legend is too short", () => {
    const hud = box(12, 200, 12, 24);
    const legend = box(12, 180, 300, 52);
    expect(fallenTop(400, { width: 100, height: 300 }, hud, legend, [])).toBeNull();
  });
  it("drops below a top element that would overlap its column, such as the title", () => {
    const hud = box(12, 200, 12, 24);
    const legend = box(12, 180, 900, 52);
    const title = box(80, 300, 44, 60); // bottom 104, over the panel column
    const top = fallenTop(1000, { width: 100, height: 300 }, hud, legend, [title]);
    expect(top).toBe(104 + (900 - 104 - 300) / 2);
    const far = box(600, 300, 12, 200); // not over the column
    expect(fallenTop(1000, { width: 100, height: 300 }, hud, legend, [far])).toBe(
      36 + (900 - 36 - 300) / 2,
    );
  });
  it("property: when shown, the panel is at the left edge and clear of the HUD, top elements and legend", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 300, max: 2000 }),
        fc.integer({ min: 60, max: 160 }),
        fc.integer({ min: 50, max: 500 }),
        fc.integer({ min: 16, max: 80 }),
        fc.integer({ min: 20, max: 80 }),
        fc.integer({ min: 0, max: 600 }),
        fc.integer({ min: 0, max: 120 }),
        (vh, w, h, hudH, legendH, titleLeft, titleH) => {
          const hud = box(EDGE_PX, 200, EDGE_PX, hudH);
          const legend = box(EDGE_PX, 180, vh - 22 - legendH, legendH);
          const title = box(titleLeft, 300, EDGE_PX, titleH);
          const top = fallenTop(vh, { width: w, height: h }, hud, legend, [title]);
          if (top === null) return;
          const panel = box(EDGE_PX, w, top, h);
          expect(overlaps(panel, hud)).toBe(false);
          expect(overlaps(panel, legend)).toBe(false);
          expect(overlaps(panel, title)).toBe(false);
          expect(panel.top).toBeGreaterThanOrEqual(hud.bottom + CLEAR_PX);
          expect(panel.bottom).toBeLessThanOrEqual(legend.top - CLEAR_PX);
        },
      ),
    );
  });
  it("property: the popover stays clear of the panel and the legend in their new places", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 701, max: 4000 }),
        fc.integer({ min: 60, max: 160 }),
        fc.integer({ min: 60, max: 260 }),
        fc.integer({ min: 1, max: 4000 }),
        (vw, panelW, legendW, rawW) => {
          const panel = box(EDGE_PX, panelW, 200, 300);
          const legend = box(EDGE_PX, legendW, 700, 52);
          const w = Math.min(rawW, popoverMaxWidth(vw, unionBox(panel, legend)));
          const pop = box((vw - w) / 2, w, 0, 2000);
          if (w > 0) {
            expect(overlaps(pop, panel)).toBe(false);
            expect(overlaps(pop, legend)).toBe(false);
          }
        },
      ),
    );
  });
  it("the union of no boxes is null, and of one box is that box", () => {
    expect(unionBox(null, null)).toBeNull();
    const a = box(1, 2, 3, 4);
    expect(unionBox(a, null)).toEqual(a);
    expect(unionBox(null, a)).toEqual(a);
    expect(unionBox(a, box(0, 10, 10, 10))).toEqual({ left: 0, right: 10, top: 3, bottom: 20 });
  });
});

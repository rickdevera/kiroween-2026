/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { coverFit, toCanvasPoint } from "../../../src/client/board/fit.js";

const dim = fc.integer({ min: 1, max: 6000 });

describe("coverFit (R4.1)", () => {
  it("covers the viewport and keeps 2:1", () => {
    fc.assert(
      fc.property(dim, dim, (vw, vh) => {
        const f = coverFit(vw, vh);
        expect(f.width).toBeGreaterThanOrEqual(vw - 1e-6);
        expect(f.height).toBeGreaterThanOrEqual(vh - 1e-6);
        expect(f.width / f.height).toBeCloseTo(2, 9);
      }),
    );
  });
  it("keeps the map centered", () => {
    fc.assert(
      fc.property(dim, dim, (vw, vh) => {
        const f = coverFit(vw, vh);
        expect(f.left + f.width / 2).toBeCloseTo(vw / 2, 6);
        expect(f.top + f.height / 2).toBeCloseTo(vh / 2, 6);
        expect(f.left).toBeLessThanOrEqual(1e-9);
        expect(f.top).toBeLessThanOrEqual(1e-9);
      }),
    );
  });
  it("is exact at 2:1, wide and tall viewports", () => {
    expect(coverFit(1000, 500)).toEqual({ width: 1000, height: 500, left: 0, top: 0 });
    expect(coverFit(2000, 500)).toEqual({ width: 2000, height: 1000, left: 0, top: -250 });
    expect(coverFit(500, 500)).toEqual({ width: 1000, height: 500, left: -250, top: 0 });
  });
  it("returns a safe box for bad input", () => {
    for (const [w, h] of [
      [0, 100],
      [100, 0],
      [-1, 5],
      [NaN, 5],
      [Infinity, 5],
    ] as const) {
      expect(coverFit(w, h)).toEqual({ width: 1, height: 1, left: 0, top: 0 });
    }
  });
});

describe("toCanvasPoint", () => {
  it("maps any point inside the viewport to a point inside the canvas", () => {
    fc.assert(
      fc.property(
        dim,
        dim,
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (vw, vh, u, v) => {
          const f = coverFit(vw, vh);
          const cw = 1280;
          const ch = 640;
          const p = toCanvasPoint(u * vw, v * vh, f, cw, ch);
          expect(p.x).toBeGreaterThanOrEqual(-1e-6);
          expect(p.x).toBeLessThanOrEqual(cw + 1e-6);
          expect(p.y).toBeGreaterThanOrEqual(-1e-6);
          expect(p.y).toBeLessThanOrEqual(ch + 1e-6);
        },
      ),
    );
  });
  it("maps the viewport center to the canvas center", () => {
    fc.assert(
      fc.property(dim, dim, (vw, vh) => {
        const p = toCanvasPoint(vw / 2, vh / 2, coverFit(vw, vh), 1280, 640);
        expect(p.x).toBeCloseTo(640, 4);
        expect(p.y).toBeCloseTo(320, 4);
      }),
    );
  });
});

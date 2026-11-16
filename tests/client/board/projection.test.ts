/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { arcPoint, project, HOUSE_LOCATION } from "../../../src/client/board/projection.js";

describe("project", () => {
  it("maps corners and center", () => {
    expect(project(90, -180, 200, 100)).toEqual({ x: 0, y: 0 });
    expect(project(-90, 180, 200, 100)).toEqual({ x: 200, y: 100 });
    expect(project(0, 0, 200, 100)).toEqual({ x: 100, y: 50 });
  });

  it("keeps any finite or non-finite input inside canvas bounds", () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.double({ noNaN: false }), fc.constant(Infinity)),
        fc.double({ noNaN: false }),
        fc.integer({ min: 1, max: 4000 }),
        fc.integer({ min: 1, max: 4000 }),
        (lat, lon, w, h) => {
          const p = project(lat, lon, w, h);
          return p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h;
        },
      ),
    );
  });

  it("places the house inside the canvas", () => {
    const p = project(HOUSE_LOCATION.lat, HOUSE_LOCATION.lon, 1280, 640);
    expect(p.x).toBeGreaterThan(0);
    expect(p.y).toBeLessThan(640);
  });
});

describe("arcPoint", () => {
  it("starts at a and ends at b", () => {
    const a = { x: 10, y: 20 };
    const b = { x: 300, y: 80 };
    expect(arcPoint(a, b, 0, 50)).toEqual(a);
    const end = arcPoint(a, b, 1, 50);
    expect(end.x).toBeCloseTo(b.x);
    expect(end.y).toBeCloseTo(b.y);
  });
});

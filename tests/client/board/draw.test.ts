/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Topology } from "topojson-specification";
import {
  ALLOWED_ARC_STYLE,
  ZOMBIE_TRAIL_STYLE,
  drawExplosion,
  landRings,
} from "../../../src/client/board/draw.js";

describe("landRings", () => {
  it("reads polygon rings from the bundled land TopoJSON", () => {
    const file = resolve(
      new URL(".", import.meta.url).pathname,
      "../../../data/world-land-110m.json",
    );
    const topo = JSON.parse(readFileSync(file, "utf8")) as Topology;
    const rings = landRings(topo);
    expect(rings.length).toBeGreaterThan(10);
    for (const r of rings)
      for (const pt of r) {
        expect(Math.abs(pt[0] ?? 999)).toBeLessThanOrEqual(180.0001);
        expect(Math.abs(pt[1] ?? 999)).toBeLessThanOrEqual(90.0001);
      }
  });
});
describe("arc styles", () => {
  it("allowed arcs are thinner and dimmer than zombie trails, and pale white", () => {
    expect(ALLOWED_ARC_STYLE.width).toBeLessThan(ZOMBIE_TRAIL_STYLE.width);
    expect(ALLOWED_ARC_STYLE.alpha).toBeLessThan(ZOMBIE_TRAIL_STYLE.alpha);
    expect(ALLOWED_ARC_STYLE.color).toBe("rgba(236,242,248,");
    expect(ZOMBIE_TRAIL_STYLE.color).toBe("rgba(126,255,87,");
  });
});
describe("drawExplosion", () => {
  function recorder(): { ctx: CanvasRenderingContext2D; radii: number[]; strokes: number } {
    const radii: number[] = [];
    const rec = { strokes: 0 };
    const ctx = new Proxy(
      {},
      {
        get: (_t, name) => {
          if (name === "arc") return (_x: number, _y: number, r: number) => radii.push(r);
          if (name === "stroke") return () => (rec.strokes += 1);
          return () => undefined;
        },
        set: () => true,
      },
    ) as unknown as CanvasRenderingContext2D;
    return {
      ctx,
      radii,
      get strokes() {
        return rec.strokes;
      },
    };
  }
  it("reduced motion is a fixed-size fade: same radius at every progress, no strokes", () => {
    const radii = new Set<number>();
    for (const p of [0, 0.3, 0.9]) {
      const r = recorder();
      drawExplosion(r.ctx, 10, 10, p, true);
      r.radii.forEach((x) => radii.add(x));
      expect(r.strokes).toBe(0);
    }
    expect(radii.size).toBe(1);
  });
  it("normal motion grows with progress", () => {
    const a = recorder();
    const b = recorder();
    drawExplosion(a.ctx, 10, 10, 0.1, false);
    drawExplosion(b.ctx, 10, 10, 0.9, false);
    expect(Math.max(...b.radii)).toBeGreaterThan(Math.max(...a.radii));
  });
});

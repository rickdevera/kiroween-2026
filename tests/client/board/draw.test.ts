/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Topology } from "topojson-specification";
import { landRings } from "../../../src/client/board/draw.js";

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

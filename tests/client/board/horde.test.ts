/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ON_SCREEN_CAP, sampled } from "../../../src/client/board/horde.js";
import { createState, DEFAULT_CONFIG, enqueue, step } from "../../../src/client/board/queue.js";
import { arcStyles } from "../../../src/client/board/draw.js";
import {
  ALLOWED_ARC_CAP,
  ALLOWED_SAMPLE_EVERY,
  ZOMBIE_CAP,
  ZOMBIE_SAMPLE_EVERY,
} from "../../../src/client/tuning.js";
import type { BoardEvent } from "../../../src/client/board/types.js";
const ev = (i: number, blocked: boolean): BoardEvent => ({
  id: "e" + i,
  status: blocked ? "blocked" : "allowed",
  origin: { lat: 0, lon: 0 },
});
describe("on-screen cap and sampling (R4.4)", () => {
  it("uses the tuned values, 40 zombies + 10 arcs = 50", () => {
    expect(ZOMBIE_CAP).toBe(40);
    expect(ALLOWED_ARC_CAP).toBe(10);
    expect(ON_SCREEN_CAP).toBe(50);
    expect(ZOMBIE_SAMPLE_EVERY).toBe(4);
    expect(ALLOWED_SAMPLE_EVERY).toBe(10);
    expect(DEFAULT_CONFIG.zombieCap).toBe(ZOMBIE_CAP);
    expect(DEFAULT_CONFIG.allowedCap).toBe(ALLOWED_ARC_CAP);
    expect(DEFAULT_CONFIG.zombieSampleEvery).toBe(ZOMBIE_SAMPLE_EVERY);
    expect(DEFAULT_CONFIG.allowedSampleEvery).toBe(ALLOWED_SAMPLE_EVERY);
  });
  it("sampled keeps exactly every Nth count", () => {
    const kept = [1, 2, 3, 4, 5, 6, 7, 8].filter((n) => sampled(n, 4));
    expect(kept).toEqual([4, 8]);
    expect(sampled(5, 1)).toBe(true);
  });
  it("visible zombies never exceed 40, arcs never exceed 10, total never exceeds 50", () => {
    fc.assert(
      fc.property(
        fc.array(fc.oneof(fc.boolean(), fc.integer({ min: 0, max: 4000 })), { maxLength: 800 }),
        (actions) => {
          const s = createState(() => 0.5);
          let n = 0;
          for (const a of actions) {
            if (typeof a === "boolean") enqueue(s, ev(n++, a), DEFAULT_CONFIG);
            else step(s, a, DEFAULT_CONFIG);
            const z = s.active.filter((o) => o.status === "blocked").length;
            const w = s.active.length - z;
            if (z > ZOMBIE_CAP || w > ALLOWED_ARC_CAP || s.active.length > ON_SCREEN_CAP) {
              return false;
            }
          }
          return true;
        },
      ),
    );
  });
  it("every pushed event is counted exactly once, before sampling", () => {
    fc.assert(
      fc.property(
        fc.array(fc.boolean(), { maxLength: 800 }),
        fc.array(fc.integer({ min: 0, max: 3000 }), { maxLength: 20 }),
        (kinds, steps) => {
          const s = createState(() => 0.5);
          kinds.forEach((b, i) => enqueue(s, ev(i, b), DEFAULT_CONFIG));
          for (const dt of steps) step(s, dt, DEFAULT_CONFIG);
          return (
            s.pushed === kinds.length &&
            s.active.length + s.queue.length + s.finished + s.skipped === s.pushed
          );
        },
      ),
    );
  });
});
describe("high-contrast arc styles (R8.3)", () => {
  it("makes allowed arcs brighter and trails opaque, and keeps zombies thicker than allowed arcs", () => {
    const n = arcStyles(false);
    const h = arcStyles(true);
    expect(h.allowed.alpha).toBeGreaterThan(n.allowed.alpha);
    expect(h.zombie.alpha).toBe(1);
    expect(h.zombie.width).toBeGreaterThan(h.allowed.width);
  });
});

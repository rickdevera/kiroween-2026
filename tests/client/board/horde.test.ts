/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  HORDE_SAMPLE_MAX,
  ON_SCREEN_CAP,
  VISIBLE_OBJECT_CAP,
  hordeSampleCount,
  hordeSlot,
} from "../../../src/client/board/horde.js";
import { createState, DEFAULT_CONFIG, enqueue, step } from "../../../src/client/board/queue.js";
import { arcStyles } from "../../../src/client/board/draw.js";
import type { BoardEvent } from "../../../src/client/board/types.js";

const ev = (i: number): BoardEvent => ({
  id: "e" + i,
  status: i % 2 === 0 ? "blocked" : "allowed",
  origin: { lat: 0, lon: 0 },
});

describe("sampled horde (R4.4)", () => {
  it("keeps one named cap: object cap plus sample max equals the on-screen cap", () => {
    expect(VISIBLE_OBJECT_CAP + HORDE_SAMPLE_MAX).toBe(ON_SCREEN_CAP);
    expect(DEFAULT_CONFIG.cap).toBe(VISIBLE_OBJECT_CAP);
  });
  it("samples nothing for an empty horde and a small horde fully", () => {
    expect(hordeSampleCount(0, 0)).toBe(0);
    expect(hordeSampleCount(3, 0)).toBe(3);
    expect(hordeSampleCount(500, 0)).toBe(HORDE_SAMPLE_MAX);
  });
  it("visible plus sampled never exceeds the cap", () => {
    fc.assert(
      fc.property(fc.nat(100000), fc.nat(200), (horde, visible) => {
        const n = hordeSampleCount(horde, visible);
        return (
          n >= 0 &&
          n <= horde &&
          n <= HORDE_SAMPLE_MAX &&
          Math.max(visible, 0) + n <= Math.max(ON_SCREEN_CAP, visible)
        );
      }),
    );
  });
  it("with the default config, active plus sampled stays under the cap", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 600 }), (pushes) => {
        const s = createState(() => 0.5);
        for (let i = 0; i < pushes; i++) enqueue(s, ev(i), DEFAULT_CONFIG);
        return s.active.length + hordeSampleCount(s.horde, s.active.length) <= ON_SCREEN_CAP;
      }),
    );
  });
  it("sampling does not change totals: every pushed event is counted exactly once", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 600 }),
        fc.array(fc.integer({ min: 0, max: 3000 }), { maxLength: 20 }),
        (pushes, steps) => {
          const s = createState(() => 0.5);
          for (let i = 0; i < pushes; i++) enqueue(s, ev(i), DEFAULT_CONFIG);
          for (const dt of steps) {
            const before = s.horde;
            hordeSampleCount(s.horde, s.active.length);
            if (s.horde !== before) return false;
            step(s, dt, DEFAULT_CONFIG);
          }
          return s.active.length + s.queue.length + s.horde + s.finished === s.pushed;
        },
      ),
    );
  });
  it("gives each sample slot a fixed, distinct position", () => {
    const seen = new Set<string>();
    for (let i = 0; i < HORDE_SAMPLE_MAX; i++) {
      const a = hordeSlot(i);
      expect(hordeSlot(i)).toEqual(a);
      seen.add(a.dx + "," + a.dy);
    }
    expect(seen.size).toBe(HORDE_SAMPLE_MAX);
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

/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { EXPLOSION_DURATION_MS } from "../../../src/client/board/defenseConfig.js";
import { createState, enqueue, step } from "../../../src/client/board/queue.js";
import type { BoardConfig, BoardEvent } from "../../../src/client/board/types.js";

const cfg: BoardConfig = {
  cap: 5,
  queueMax: 10,
  blockedDurationMs: 1000,
  allowedDurationMs: 500,
  hordeDrainPerSec: 10,
};

const ev = (i: number, status: BoardEvent["status"] = "blocked"): BoardEvent => ({
  id: "e" + i,
  status,
  origin: { lat: 0, lon: 0 },
});

const accounted = (s: ReturnType<typeof createState>): number =>
  s.active.length + s.queue.length + s.horde + s.finished;

describe("object cap and horde", () => {
  it("never shows more than cap objects and aggregates overflow", () => {
    const s = createState();
    for (let i = 0; i < 100; i++) enqueue(s, ev(i), cfg);
    expect(s.active.length).toBe(5);
    expect(s.queue.length).toBe(10);
    expect(s.horde).toBe(85);
  });

  it("promotes queued events as objects finish", () => {
    const s = createState();
    for (let i = 0; i < 8; i++) enqueue(s, ev(i), cfg);
    step(s, 1001, cfg); // all five detonate
    step(s, EXPLOSION_DURATION_MS, cfg); // explosions end
    expect(s.active.length).toBe(3);
    expect(s.queue.length).toBe(0);
    expect(s.finished).toBe(5);
  });

  it("uses a shorter flight for allowed events", () => {
    const s = createState();
    enqueue(s, ev(1, "allowed"), cfg);
    expect(s.active[0]?.duration).toBe(500);
  });

  it("drains the horde when idle", () => {
    const s = createState();
    for (let i = 0; i < 30; i++) enqueue(s, ev(i), cfg);
    for (let i = 0; i < 100; i++) step(s, 500, cfg);
    expect(s.horde).toBe(0);
    expect(s.active.length + s.queue.length).toBe(0);
    expect(s.finished).toBe(30);
  });

  it("holds invariants under arbitrary push/step sequences", () => {
    const action = fc.oneof(fc.constant<"push">("push"), fc.integer({ min: 0, max: 3000 }));
    fc.assert(
      fc.property(fc.array(action, { maxLength: 300 }), (actions) => {
        const s = createState();
        let n = 0;
        for (const a of actions) {
          if (a === "push") enqueue(s, ev(n++), cfg);
          else step(s, a, cfg);
          if (s.active.length > cfg.cap) return false;
          if (s.queue.length > cfg.queueMax) return false;
          if (accounted(s) !== s.pushed) return false;
        }
        return true;
      }),
    );
  });
});

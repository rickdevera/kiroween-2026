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
  zombieCap: 5,
  allowedCap: 3,
  zombieSampleEvery: 4,
  allowedSampleEvery: 10,
  blockedDurationMs: 1000,
  allowedDurationMs: 500,
};
const ev = (i: number, status: BoardEvent["status"] = "blocked"): BoardEvent => ({
  id: "e" + i,
  status,
  origin: { lat: 0, lon: 0 },
});
const accounted = (s: ReturnType<typeof createState>): number =>
  s.active.length + s.queue.length + s.finished + s.skipped;
const count = (s: ReturnType<typeof createState>, k: BoardEvent["status"]): number =>
  s.active.filter((o) => o.status === k).length;
describe("per-kind caps and sampling", () => {
  it("draws up to the cap, then keeps 1 in N further events as waiting", () => {
    const s = createState();
    for (let i = 0; i < 5 + 40; i++) enqueue(s, ev(i), cfg);
    expect(s.active.length).toBe(5);
    // 40 further events, 1 in 4 kept = 10, but waiting is limited to the cap (5).
    expect(s.queue.length).toBe(5);
    expect(s.skipped).toBe(35);
    expect(s.pushed).toBe(45);
  });
  it("sampling is a counter: the 4th, 8th, ... further blocked event is kept", () => {
    const s = createState();
    for (let i = 0; i < 5; i++) enqueue(s, ev(i), cfg);
    for (let i = 5; i < 13; i++) enqueue(s, ev(i), cfg);
    expect(s.queue.map((e) => e.id)).toEqual(["e8", "e12"]);
  });
  it("keeps separate caps: allowed traffic does not use zombie slots", () => {
    const s = createState();
    for (let i = 0; i < 100; i++) enqueue(s, ev(i, "allowed"), cfg);
    expect(count(s, "allowed")).toBe(3);
    expect(count(s, "blocked")).toBe(0);
    enqueue(s, ev(1000), cfg);
    expect(count(s, "blocked")).toBe(1);
  });
  it("promotes a waiting event when a slot of its kind frees", () => {
    const s = createState();
    for (let i = 0; i < 9; i++) enqueue(s, ev(i), cfg); // 5 active, e8 waiting
    expect(s.queue.length).toBe(1);
    step(s, 1001, cfg);
    step(s, EXPLOSION_DURATION_MS, cfg);
    expect(s.queue.length).toBe(0);
    expect(s.active.map((o) => o.id)).toEqual(["e8"]);
    expect(s.finished).toBe(5);
  });
  it("uses a shorter flight for allowed events", () => {
    const s = createState();
    enqueue(s, ev(1, "allowed"), cfg);
    expect(s.active[0]?.duration).toBe(500);
  });
  it("holds the caps and counts every event once under arbitrary push/step sequences", () => {
    const action = fc.oneof(
      fc.constant<"b">("b"),
      fc.constant<"a">("a"),
      fc.integer({ min: 0, max: 3000 }),
    );
    fc.assert(
      fc.property(fc.array(action, { maxLength: 400 }), (actions) => {
        const s = createState();
        let n = 0;
        for (const a of actions) {
          if (a === "b") enqueue(s, ev(n++), cfg);
          else if (a === "a") enqueue(s, ev(n++, "allowed"), cfg);
          else step(s, a, cfg);
          if (count(s, "blocked") > cfg.zombieCap) return false;
          if (count(s, "allowed") > cfg.allowedCap) return false;
          if (s.queue.filter((e) => e.status === "blocked").length > cfg.zombieCap) return false;
          if (s.queue.filter((e) => e.status === "allowed").length > cfg.allowedCap) return false;
          if (accounted(s) !== s.pushed) return false;
        }
        return true;
      }),
    );
  });
  it("assigns each drawn zombie the next place in the face cycle", () => {
    const s = createState();
    for (let i = 0; i < 5; i++) enqueue(s, ev(i), cfg);
    enqueue(s, ev(99, "allowed"), cfg);
    expect(s.active.filter((o) => o.status === "blocked").map((o) => o.faceIndex)).toEqual([
      0, 1, 2, 3, 4,
    ]);
    expect(s.active.find((o) => o.status === "allowed")?.faceIndex).toBeUndefined();
  });
});

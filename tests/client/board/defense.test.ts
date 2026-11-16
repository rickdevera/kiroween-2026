/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  AUTO_INTERVAL_MS,
  HITBOX_RADIUS_PX,
  MAX_MISSILES,
  MISSILE_DURATION_MS,
  fireMissile,
  findHit,
  stepDefense,
  zombiePosition,
} from "../../../src/client/board/defense.js";
import { createState, enqueue, step } from "../../../src/client/board/queue.js";
import type { BoardConfig, BoardEvent } from "../../../src/client/board/types.js";

const W = 1280;
const H = 640;
const cfg: BoardConfig = {
  cap: 50,
  queueMax: 500,
  blockedDurationMs: 4000,
  allowedDurationMs: 2000,
  hordeDrainPerSec: 10,
};
const ev = (i: number, status: BoardEvent["status"] = "blocked"): BoardEvent => ({
  id: "e" + i,
  status,
  origin: { lat: 51.5, lon: -0.1 },
});
const pt = fc.record({
  x: fc.double({ min: -2000, max: 2000, noNaN: true }),
  y: fc.double({ min: -2000, max: 2000, noNaN: true }),
});

describe("hit detection", () => {
  it("hits inside the hitbox and misses just outside it", () => {
    expect(findHit({ x: 0, y: 0 }, [{ x: HITBOX_RADIUS_PX, y: 0 }])).toBe(0);
    expect(findHit({ x: 0, y: 0 }, [{ x: HITBOX_RADIUS_PX + 0.01, y: 0 }])).toBe(-1);
  });
  it("picks the closest zombie", () => {
    expect(
      findHit({ x: 0, y: 0 }, [
        { x: 10, y: 0 },
        { x: 3, y: 0 },
      ]),
    ).toBe(1);
  });
  it("never reports a hit outside the hitbox (property)", () => {
    fc.assert(
      fc.property(pt, fc.array(pt, { maxLength: 20 }), (target, cands) => {
        const i = findHit(target, cands);
        if (i === -1) {
          return cands.every((c) => Math.hypot(c.x - target.x, c.y - target.y) > HITBOX_RADIUS_PX);
        }
        const c = cands[i];
        return !!c && Math.hypot(c.x - target.x, c.y - target.y) <= HITBOX_RADIUS_PX;
      }),
    );
  });
  it("is pure: same input, same result, input unchanged (property)", () => {
    fc.assert(
      fc.property(pt, fc.array(pt, { maxLength: 20 }), (target, cands) => {
        const copy = JSON.parse(JSON.stringify(cands)) as typeof cands;
        const a = findHit(target, cands);
        const b = findHit(target, cands);
        return a === b && JSON.stringify(cands) === JSON.stringify(copy);
      }),
    );
  });
  it("ignores draw-only values: extra sprite fields do not change the result (property)", () => {
    fc.assert(
      fc.property(
        pt,
        fc.array(pt, { maxLength: 20 }),
        fc.double({ min: 0.1, max: 500, noNaN: true }),
        (target, cands, size) => {
          const decorated = cands.map((c) => ({ ...c, radius: size, width: size, scale: size }));
          return findHit(target, decorated) === findHit(target, cands);
        },
      ),
    );
  });
  it("has one hitbox constant and does not import drawing code", () => {
    const src = readFileSync("src/client/board/defense.ts", "utf8");
    expect(src.match(/HITBOX_RADIUS_PX\s*=/g)).toHaveLength(1);
    expect(src).not.toMatch(/from "\.\/draw\.js"|drawZombie/);
  });
});

describe("missiles", () => {
  it("fires from the house and is capped", () => {
    const s = createState();
    for (let i = 0; i < MAX_MISSILES + 5; i++) fireMissile(s, { x: 100, y: 100 }, W, H);
    expect(s.missiles).toHaveLength(MAX_MISSILES);
  });
  it("ignores non-finite targets", () => {
    const s = createState();
    expect(fireMissile(s, { x: NaN, y: 1 }, W, H)).toBe(false);
    expect(s.missiles).toHaveLength(0);
  });
  it("downs a zombie it lands on and adds to the tally", () => {
    const s = createState();
    enqueue(s, ev(1), cfg);
    step(s, 1000, cfg);
    const z = s.active[0];
    expect(z).toBeDefined();
    if (!z) return;
    fireMissile(s, zombiePosition(z, W, H), W, H);
    // Zombie moves while the missile flies, so aim at where it will be.
    s.missiles.length = 0;
    const ahead = { ...z, elapsed: z.elapsed + MISSILE_DURATION_MS };
    fireMissile(s, zombiePosition(ahead, W, H), W, H);
    step(s, MISSILE_DURATION_MS, cfg);
    stepDefense(s, MISSILE_DURATION_MS, W, H, false);
    expect(s.downed).toBe(1);
    expect(s.active).toHaveLength(0);
    expect(s.breached).toBe(0);
  });
  it("misses when the target point is outside the hitbox", () => {
    const s = createState();
    enqueue(s, ev(1), cfg);
    step(s, 1000, cfg);
    fireMissile(s, { x: 5, y: 5 }, W, H);
    stepDefense(s, MISSILE_DURATION_MS, W, H, false);
    expect(s.downed).toBe(0);
    expect(s.active).toHaveLength(1);
  });
  it("does not down allowed arcs", () => {
    const s = createState();
    enqueue(s, ev(1, "allowed"), cfg);
    step(s, 500, cfg);
    const z = s.active[0];
    if (!z) throw new Error("no object");
    fireMissile(s, zombiePosition(z, W, H), W, H);
    stepDefense(s, MISSILE_DURATION_MS, W, H, false);
    expect(s.downed).toBe(0);
  });
});

describe("breach", () => {
  it("counts a blocked zombie that reaches the house, once, and removes it", () => {
    const s = createState();
    enqueue(s, ev(1), cfg);
    step(s, cfg.blockedDurationMs + 1, cfg);
    expect(s.breached).toBe(1);
    expect(s.downed).toBe(0);
    expect(s.active).toHaveLength(0);
    step(s, 1000, cfg);
    expect(s.breached).toBe(1);
  });
  it("does not count allowed arcs as breaches", () => {
    const s = createState();
    enqueue(s, ev(1, "allowed"), cfg);
    step(s, cfg.allowedDurationMs + 1, cfg);
    expect(s.breached).toBe(0);
  });
});

describe("auto-defense", () => {
  it("does nothing when off", () => {
    const s = createState();
    enqueue(s, ev(1), cfg);
    step(s, 500, cfg);
    stepDefense(s, AUTO_INTERVAL_MS * 3, W, H, false);
    expect(s.missiles).toHaveLength(0);
    expect(s.downed).toBe(0);
  });
  it("intercepts zombies when on", () => {
    const s = createState();
    for (let i = 0; i < 3; i++) enqueue(s, ev(i), cfg);
    for (let t = 0; t < 3500; t += 50) {
      step(s, 50, cfg);
      stepDefense(s, 50, W, H, true);
    }
    expect(s.downed).toBeGreaterThan(0);
  });
});

describe("each zombie ends exactly once (property)", () => {
  it("downed + breached + still in play equals blocked pushed; never both", () => {
    const action = fc.oneof(
      fc.record({ k: fc.constant("push" as const), blocked: fc.boolean() }),
      fc.record({
        k: fc.constant("fire" as const),
        x: fc.double({ min: 0, max: W, noNaN: true }),
        y: fc.double({ min: 0, max: H, noNaN: true }),
      }),
      fc.record({ k: fc.constant("tick" as const), dt: fc.integer({ min: 0, max: 800 }) }),
    );
    fc.assert(
      fc.property(fc.array(action, { maxLength: 80 }), fc.boolean(), (actions, auto) => {
        const s = createState();
        let n = 0;
        let blockedPushed = 0;
        for (const a of actions) {
          if (a.k === "push") {
            n += 1;
            if (a.blocked) blockedPushed += 1;
            enqueue(s, ev(n, a.blocked ? "blocked" : "allowed"), cfg);
          } else if (a.k === "fire") fireMissile(s, { x: a.x, y: a.y }, W, H);
          else {
            step(s, a.dt, cfg);
            stepDefense(s, a.dt, W, H, auto);
          }
        }
        const inPlay =
          s.active.filter((o) => o.status === "blocked").length +
          s.queue.filter((e) => e.status === "blocked").length;
        return s.downed + s.breached + inPlay === blockedPushed;
      }),
    );
  });
});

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
import {
  BLOCKED_FLIGHT_MS,
  EXPLOSION_DURATION_MS,
  PERIMETER_BAND_MAX,
  PERIMETER_BAND_MIN,
} from "../../../src/client/board/defenseConfig.js";
import { createState, enqueue, step } from "../../../src/client/board/queue.js";
import {
  createStatus,
  recordEvent,
  recordScore,
  snapshot,
} from "../../../src/client/status/status.js";
import type { BoardConfig, BoardEvent, BoardState } from "../../../src/client/board/types.js";

const W = 1280;
const H = 640;
const cfg: BoardConfig = {
  zombieCap: 500,
  allowedCap: 500,
  zombieSampleEvery: 1,
  allowedSampleEvery: 1,
  blockedDurationMs: 4000,
  allowedDurationMs: 2000,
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

/** Aim a user missile at where a zombie will be when the missile lands. */
function fireAhead(s: BoardState, z: BoardState["active"][number]): void {
  const ahead = { ...z, elapsed: z.elapsed + MISSILE_DURATION_MS };
  fireMissile(s, zombiePosition(ahead, W, H), W, H);
}
const stepBoth = (s: BoardState, dt: number, auto = false): void => {
  step(s, dt, cfg);
  stepDefense(s, dt, W, H, auto);
};
describe("config", () => {
  it("keeps the band inside (0,1) so detonation is before the house", () => {
    expect(PERIMETER_BAND_MIN).toBeGreaterThan(0);
    expect(PERIMETER_BAND_MIN).toBeLessThanOrEqual(PERIMETER_BAND_MAX);
    expect(PERIMETER_BAND_MAX).toBeLessThan(1);
    expect(EXPLOSION_DURATION_MS).toBeGreaterThan(0);
    expect(BLOCKED_FLIGHT_MS).toBeGreaterThan(0);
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
  it("detonates early a zombie it lands on: state shot, score +1", () => {
    const s = createState(() => 1);
    enqueue(s, ev(1), cfg);
    step(s, 1000, cfg);
    const z = s.active[0];
    if (!z) throw new Error("no zombie");
    fireAhead(s, z);
    stepBoth(s, MISSILE_DURATION_MS);
    expect(z.state).toBe("shot");
    expect(s.shot).toBe(1);
    expect(s.score).toBe(1);
    expect(s.detonated).toBe(0);
  });
  it("a shot zombie explodes, then leaves play", () => {
    const s = createState(() => 1);
    enqueue(s, ev(1), cfg);
    step(s, 1000, cfg);
    const z = s.active[0];
    if (!z) throw new Error("no zombie");
    fireAhead(s, z);
    stepBoth(s, MISSILE_DURATION_MS);
    expect(s.active).toHaveLength(1);
    stepBoth(s, EXPLOSION_DURATION_MS);
    expect(s.active).toHaveLength(0);
    expect(s.score).toBe(1);
  });
  it("misses when the target point is outside the hitbox", () => {
    const s = createState(() => 1);
    enqueue(s, ev(1), cfg);
    step(s, 1000, cfg);
    fireMissile(s, { x: 5, y: 5 }, W, H);
    stepDefense(s, MISSILE_DURATION_MS, W, H, false);
    expect(s.shot).toBe(0);
    expect(s.score).toBe(0);
    expect(s.active[0]?.state).toBe("inbound");
  });
  it("does not shoot allowed arcs", () => {
    const s = createState();
    enqueue(s, ev(1, "allowed"), cfg);
    step(s, 500, cfg);
    const z = s.active[0];
    if (!z) throw new Error("no object");
    fireMissile(s, zombiePosition(z, W, H), W, H);
    stepDefense(s, MISSILE_DURATION_MS, W, H, false);
    expect(s.shot).toBe(0);
    expect(s.score).toBe(0);
  });
  it("does not score an auto-defense kill", () => {
    const s = createState(() => 1);
    for (let i = 0; i < 3; i++) enqueue(s, ev(i), cfg);
    for (let t = 0; t < 3500; t += 50) stepBoth(s, 50, true);
    expect(s.shot).toBeGreaterThan(0);
    expect(s.score).toBe(0);
  });
});
describe("auto-detonation", () => {
  it("a blocked zombie detonates before the house, with no breach state", () => {
    const s = createState();
    enqueue(s, ev(1), cfg);
    step(s, cfg.blockedDurationMs + 1, cfg);
    expect(s.detonated).toBe(1);
    expect(s.shot).toBe(0);
    expect(s.score).toBe(0);
    expect(s.active[0]?.state).toBe("detonated");
    step(s, EXPLOSION_DURATION_MS, cfg);
    expect(s.active).toHaveLength(0);
    step(s, 1000, cfg);
    expect(s.detonated).toBe(1);
    expect("breached" in s).toBe(false);
  });
  it("chooses the detonation point at launch, inside the band", () => {
    expect(
      (() => {
        const s = createState(() => 0);
        enqueue(s, ev(1), cfg);
        return s.active[0]?.detonateAt;
      })(),
    ).toBe(PERIMETER_BAND_MIN);
    const s = createState(() => 1);
    enqueue(s, ev(1), cfg);
    expect(s.active[0]?.detonateAt).toBe(PERIMETER_BAND_MAX);
  });
  it("allowed arcs just end, with no detonation", () => {
    const s = createState();
    enqueue(s, ev(1, "allowed"), cfg);
    step(s, cfg.allowedDurationMs + 1, cfg);
    expect(s.detonated).toBe(0);
    expect(s.active).toHaveLength(0);
  });
  it("detonation point is on the path, before the house, inside the band (property)", () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1, max: 2, noNaN: true }),
        fc.double({ min: -90, max: 90, noNaN: true }),
        fc.double({ min: -180, max: 180, noNaN: true }),
        fc.integer({ min: 1, max: 20000 }),
        (r, lat, lon, dt) => {
          const s = createState(() => r);
          enqueue(s, { id: "p", status: "blocked", origin: { lat, lon } }, cfg);
          const z = s.active[0];
          if (!z) return false;
          const t = z.detonateAt;
          if (!(t >= PERIMETER_BAND_MIN && t <= PERIMETER_BAND_MAX && t < 1)) return false;
          step(s, dt, cfg);
          // After detonation, the zombie stays frozen at exactly the chosen point of its path.
          if (z.state === "detonated") {
            if (Math.abs(z.elapsed / z.duration - t) > 1e-9) return false;
            const p = zombiePosition(z, W, H);
            const onPath = zombiePosition({ ...z, elapsed: t * z.duration }, W, H);
            return p.x === onPath.x && p.y === onPath.y;
          }
          return z.elapsed / z.duration < t;
        },
      ),
    );
  });
});
describe("auto-defense", () => {
  it("does nothing when off", () => {
    const s = createState();
    enqueue(s, ev(1), cfg);
    step(s, 500, cfg);
    stepDefense(s, AUTO_INTERVAL_MS * 3, W, H, false);
    expect(s.missiles).toHaveLength(0);
    expect(s.shot).toBe(0);
  });
  it("intercepts zombies when on", () => {
    const s = createState(() => 1);
    for (let i = 0; i < 3; i++) enqueue(s, ev(i), cfg);
    for (let t = 0; t < 3500; t += 50) stepBoth(s, 50, true);
    expect(s.shot).toBeGreaterThan(0);
  });
});
const actionArb = fc.oneof(
  fc.record({ k: fc.constant("push" as const), blocked: fc.boolean() }),
  fc.record({
    k: fc.constant("fire" as const),
    x: fc.double({ min: 0, max: W, noNaN: true }),
    y: fc.double({ min: 0, max: H, noNaN: true }),
  }),
  fc.record({ k: fc.constant("tick" as const), dt: fc.integer({ min: 0, max: 800 }) }),
);
type Action = fc.GetArbitrary<typeof actionArb> extends fc.Arbitrary<infer T> ? T : never;
/** Run actions against a board and the status engine, as the board does. */
function run(actions: readonly Action[], auto: boolean, withFire: boolean, seed: number) {
  let r = seed;
  const rand = (): number => {
    r = (r * 1664525 + 1013904223) % 4294967296;
    return r / 4294967296;
  };
  const s = createState(rand);
  const status = createStatus();
  let clock = 0;
  let synced = 0;
  let n = 0;
  let blockedPushed = 0;
  for (const a of actions) {
    if (a.k === "push") {
      n += 1;
      if (a.blocked) blockedPushed += 1;
      const e = ev(n, a.blocked ? "blocked" : "allowed");
      recordEvent(status, clock, e.status);
      enqueue(s, e, cfg);
    } else if (a.k === "fire") {
      if (withFire) fireMissile(s, { x: a.x, y: a.y }, W, H);
    } else {
      clock += a.dt;
      stepBoth(s, a.dt, auto);
    }
    recordScore(status, s.score - synced);
    synced = s.score;
  }
  return { s, status, clock, blockedPushed };
}
describe("end states (property)", () => {
  // Up to 80 pushes never reach the caps (500), so nothing is sampled out and counts are exact.
  it("every zombie ends shot or detonated, exactly once, never breached", () => {
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 80 }), fc.boolean(), (actions, auto) => {
        const { s, blockedPushed } = run(actions, auto, true, 7);
        for (let i = 0; i < 400; i++) stepBoth(s, 100, auto);
        return (
          s.skipped === 0 &&
          s.active.length === 0 &&
          s.queue.length === 0 &&
          !("breached" in s) &&
          s.shot + s.detonated === blockedPushed
        );
      }),
    );
  });
  it("at any moment shot + detonated + still inbound or queued equals blocked pushed", () => {
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 80 }), fc.boolean(), (actions, auto) => {
        const { s, blockedPushed } = run(actions, auto, true, 11);
        const inPlay =
          s.active.filter((o) => o.status === "blocked" && o.state === "inbound").length +
          s.queue.filter((e) => e.status === "blocked").length;
        return s.skipped === 0 && s.shot + s.detonated + inPlay === blockedPushed;
      }),
    );
  });
});
describe("score and Pi-hole totals (property)", () => {
  it("game score never exceeds the blocked total", () => {
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 100 }), fc.boolean(), (actions, auto) => {
        const { s, status, clock } = run(actions, auto, true, 3);
        const snap = snapshot(status, clock);
        return s.score <= snap.totals.blocked && snap.score === s.score && s.score <= s.shot;
      }),
    );
  });
  it("Pi-hole totals and DEFCON are unchanged by user fire (property)", () => {
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 100 }), (actions) => {
        const a = run(actions, false, true, 5);
        const b = run(actions, false, false, 5);
        const sa = snapshot(a.status, a.clock);
        const sb = snapshot(b.status, b.clock);
        return (
          JSON.stringify(sa.totals) === JSON.stringify(sb.totals) &&
          sa.defcon === sb.defcon &&
          sa.blockRate === sb.blockRate &&
          a.s.pushed === b.s.pushed
        );
      }),
    );
  });
  it("the score only moves when the user shoots", () => {
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 100 }), (actions) => {
        const { s } = run(actions, false, false, 9);
        return s.score === 0 && s.shot === 0;
      }),
    );
  });
});

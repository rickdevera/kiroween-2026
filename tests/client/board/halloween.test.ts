/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import {
  CANDY_CORN_COLORS,
  CANDY_CORN_LENGTH_PX,
  FACE_HEIGHT_PX,
  PUMPKIN_BUCKET_STYLE,
  ZOMBIE_TRAIL_STYLE,
  ZOMBIE_TRAIL_STYLE_HC,
  candyCornBands,
  drawMissile,
  drawObject,
  missileHeading,
} from "../../../src/client/board/draw.js";
import {
  HITBOX_RADIUS_PX,
  MISSILE_DURATION_MS,
  fireMissile,
  stepDefense,
  zombiePosition,
} from "../../../src/client/board/defense.js";
import { createState, enqueue, step } from "../../../src/client/board/queue.js";
import {
  createStatus,
  recordEvent,
  recordScore,
  snapshot,
} from "../../../src/client/status/status.js";
import { createFallen, recordDestroyed, stepFallen } from "../../../src/client/fallen/timing.js";
import { createFlashBudget } from "../../../src/client/status/flashBudget.js";
import type { BoardConfig, BoardEvent, Missile } from "../../../src/client/board/types.js";
const W = 1280;
const H = 640;
/** A canvas context that records the calls made on it and accepts every property write. */
function recorder(): { ctx: CanvasRenderingContext2D; calls: { name: string; args: unknown[] }[] } {
  const calls: { name: string; args: unknown[] }[] = [];
  const ctx = new Proxy(
    {},
    {
      get:
        (_t, name) =>
        (...args: unknown[]) =>
          void calls.push({ name: String(name), args }),
      set: () => true,
    },
  ) as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}
describe("candy corn (R5.8)", () => {
  it("has three bands from base to tip: yellow, orange, white", () => {
    const bands = candyCornBands();
    expect(bands.map((b) => b.color)).toEqual([
      CANDY_CORN_COLORS.base,
      CANDY_CORN_COLORS.middle,
      CANDY_CORN_COLORS.tip,
    ]);
    // Tip at the origin, base one length back along the heading, tapering toward the tip.
    const xs = bands.flatMap((b) => b.points.map((p) => p.x));
    expect(Math.max(...xs)).toBeCloseTo(0);
    expect(Math.min(...xs)).toBeCloseTo(-CANDY_CORN_LENGTH_PX);
    const width = (i: number): number => {
      const pts = bands[i]?.points ?? [];
      return Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y));
    };
    expect(width(0)).toBeGreaterThan(width(2));
  });
  it("is rotated to the heading and drawn at the missile's point; the missile is unchanged", () => {
    const m: Missile = { x0: 0, y0: 0, x1: 0, y1: 100, elapsed: 225, duration: 450 };
    const copy = { ...m };
    const r = recorder();
    drawMissile(r.ctx, m, true);
    expect(r.calls.find((c) => c.name === "translate")?.args).toEqual([0, 50]);
    expect(r.calls.find((c) => c.name === "rotate")?.args).toEqual([Math.PI / 2]);
    expect(r.calls.filter((c) => c.name === "fill")).toHaveLength(3);
    expect(m).toEqual(copy);
    expect(missileHeading(m)).toBeCloseTo(Math.PI / 2);
  });
  it("off: the original streak, no rotation", () => {
    const r = recorder();
    drawMissile(r.ctx, { x0: 0, y0: 0, x1: 10, y1: 0, elapsed: 100, duration: 450 });
    expect(r.calls.some((c) => c.name === "rotate")).toBe(false);
    expect(r.calls.some((c) => c.name === "stroke")).toBe(true);
  });
});
describe("pumpkin buckets (R4.3)", () => {
  const allowed = {
    id: "a",
    status: "allowed" as const,
    origin: { lat: 40, lon: -74 },
    elapsed: 1000,
    duration: 2500,
    state: "inbound" as const,
    detonateAt: 1,
    explosionMs: 0,
  };
  it("is smaller and dimmer than a zombie: shape and brightness, not color alone", () => {
    expect(PUMPKIN_BUCKET_STYLE.radius * 2).toBeLessThan(FACE_HEIGHT_PX / 2);
    expect(PUMPKIN_BUCKET_STYLE.alpha).toBeLessThan(ZOMBIE_TRAIL_STYLE.alpha);
    expect(PUMPKIN_BUCKET_STYLE.alphaHc).toBeLessThan(ZOMBIE_TRAIL_STYLE_HC.alpha);
  });
  it("on: draws a bucket (body, rim, handle) in place of the arc; off: the arc only", () => {
    const on = recorder();
    drawObject(on.ctx, allowed, W, H, false, undefined, false, true);
    expect(on.calls.some((c) => c.name === "ellipse")).toBe(true);
    expect(on.calls.some((c) => c.name === "fillRect")).toBe(true);
    const off = recorder();
    drawObject(off.ctx, allowed, W, H, false, undefined, false, false);
    expect(off.calls.some((c) => c.name === "ellipse")).toBe(false);
    expect(off.calls.filter((c) => c.name === "lineTo").length).toBeGreaterThan(10);
  });
});
describe("Halloween mode and the Whacked! panel change no statistic (R5.5, R6.2, R12.8)", () => {
  const cfg: BoardConfig = {
    zombieCap: 6,
    allowedCap: 4,
    zombieSampleEvery: 2,
    allowedSampleEvery: 3,
    blockedDurationMs: 3500,
    allowedDurationMs: 2500,
  };
  it("property: same events and shots give the same Pi-hole totals, game score and Threat Level, on or off", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            dt: fc.integer({ min: 1, max: 150 }),
            events: fc.array(fc.constantFrom<BoardEvent["status"]>("blocked", "allowed"), {
              maxLength: 4,
            }),
            shoot: fc.boolean(),
          }),
          { maxLength: 120 },
        ),
        fc.boolean(),
        fc.integer({ min: 1, max: 2 ** 31 - 1 }),
        (frames, auto, seed) => {
          const run = (halloween: boolean) => {
            let x = seed;
            const state = createState(() => {
              x = (x * 48271) % 2147483647;
              return x / 2147483647;
            });
            const status = createStatus();
            const fallen = createFallen(10);
            const budget = createFlashBudget();
            const r = recorder();
            let now = 0;
            let n = 0;
            let synced = 0;
            for (const f of frames) {
              now += f.dt;
              for (const st of f.events) {
                const e: BoardEvent = { id: "e" + n++, status: st, origin: { lat: 10, lon: 20 } };
                recordEvent(status, now, st);
                enqueue(state, e, cfg);
              }
              const z = state.active.find((o) => o.status === "blocked" && o.state === "inbound");
              if (f.shoot && z)
                fireMissile(
                  state,
                  zombiePosition({ ...z, elapsed: z.elapsed + MISSILE_DURATION_MS }, W, H),
                  W,
                  H,
                );
              state.destroyed = [];
              step(state, f.dt, cfg);
              stepDefense(state, f.dt, W, H, auto);
              for (const d of state.destroyed) recordDestroyed(fallen, d.faceIndex, now);
              // The panel is shown only with Halloween mode on; its counts keep counting either way.
              stepFallen(fallen, now, false, budget, halloween);
              recordScore(status, state.score - synced);
              synced = state.score;
              for (const o of state.active)
                drawObject(r.ctx, o, W, H, false, undefined, false, halloween);
              for (const m of state.missiles) drawMissile(r.ctx, m, halloween);
            }
            return {
              snap: snapshot(status, now),
              score: state.score,
              shot: state.shot,
              detonated: state.detonated,
              pushed: state.pushed,
              hits: fallen.confirmedHits,
              counts: [...fallen.counts],
            };
          };
          const on = run(true);
          const off = run(false);
          expect(on.snap).toEqual(off.snap);
          expect(on.score).toBe(off.score);
          expect(on.shot).toBe(off.shot);
          expect(on.detonated).toBe(off.detonated);
          expect(on.pushed).toBe(off.pushed);
          // Confirmed hits counts destructions only; it is not the score or a Pi-hole total.
          expect(on.hits).toBe(on.shot + on.detonated);
          expect(off.hits).toBe(on.hits);
          // Cell counts keep counting while Halloween mode is off (R12.2).
          expect(off.counts).toEqual(on.counts);
        },
      ),
    );
  });
  it("the hitbox stays one fixed radius, independent of the candy corn size", () => {
    expect(HITBOX_RADIUS_PX).toBe(18);
  });
});

/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import {
  MISSILE_DURATION_MS,
  fireMissile,
  stepDefense,
  zombiePosition,
} from "../../../src/client/board/defense.js";
import { createState, enqueue, step } from "../../../src/client/board/queue.js";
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
  domain: "tracker" + i + ".example",
});
/** One board frame as board.ts runs it: clear the list, then step the queue and the defense. */
function frame(s: BoardState, dt: number, auto: boolean): void {
  s.destroyed = [];
  step(s, dt, cfg);
  stepDefense(s, dt, W, H, auto);
}
describe("per-frame destroyed list (R12.2)", () => {
  it("records a user shot with the zombie's launch face", () => {
    const s = createState(() => 1);
    enqueue(s, ev(1), cfg);
    enqueue(s, { ...ev(2), origin: { lat: -30, lon: 140 } }, cfg);
    const z = s.active[1];
    if (!z) throw new Error("no zombie");
    fireMissile(s, zombiePosition({ ...z, elapsed: MISSILE_DURATION_MS }, W, H), W, H);
    frame(s, MISSILE_DURATION_MS, false);
    expect(s.destroyed).toEqual([{ faceIndex: 1, cause: "user" }]);
  });
  it("records an auto-defense hit and a perimeter detonation", () => {
    const s = createState(() => 0);
    enqueue(s, ev(1), cfg);
    const kinds = new Set<string>();
    for (let t = 0; t < 6000; t += 16) {
      frame(s, 16, true);
      for (const d of s.destroyed) kinds.add(d.cause);
    }
    const p = createState(() => 0);
    enqueue(p, ev(1), cfg);
    for (let t = 0; t < 6000; t += 16) {
      frame(p, 16, false);
      for (const d of p.destroyed) kinds.add(d.cause);
    }
    expect(kinds.has("auto")).toBe(true);
    expect(kinds.has("perimeter")).toBe(true);
    expect([...kinds].every((k) => k === "user" || k === "auto" || k === "perimeter")).toBe(true);
  });
  it("property: each frame's list matches the counter rises, by cause, and never carries a domain", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            dt: fc.integer({ min: 1, max: 200 }),
            spawn: fc.integer({ min: 0, max: 3 }),
            shoot: fc.boolean(),
          }),
          { maxLength: 150 },
        ),
        fc.boolean(),
        fc.integer({ min: 1, max: 2 ** 31 - 1 }),
        (frames, auto, seed) => {
          let x = seed;
          const rand = (): number => {
            x = (x * 48271) % 2147483647;
            return x / 2147483647;
          };
          const s = createState(rand);
          let n = 0;
          const faces = new Map<string, number>();
          for (const f of frames) {
            for (let i = 0; i < f.spawn; i++) enqueue(s, ev(n++), cfg);
            for (const o of s.active) if (o.faceIndex !== undefined) faces.set(o.id, o.faceIndex);
            const z = s.active.find((o) => o.status === "blocked" && o.state === "inbound");
            if (f.shoot && z)
              fireMissile(
                s,
                zombiePosition({ ...z, elapsed: z.elapsed + MISSILE_DURATION_MS }, W, H),
                W,
                H,
              );
            const before = { score: s.score, shot: s.shot, detonated: s.detonated };
            frame(s, f.dt, auto);
            const by = (c: string): number => s.destroyed.filter((d) => d.cause === c).length;
            expect(by("user")).toBe(s.score - before.score);
            expect(by("auto")).toBe(s.shot - before.shot - (s.score - before.score));
            expect(by("perimeter")).toBe(s.detonated - before.detonated);
            const known = new Set(faces.values());
            for (const d of s.destroyed) {
              expect(Object.keys(d).sort()).toEqual(["cause", "faceIndex"]);
              expect(known.has(d.faceIndex ?? -1)).toBe(true);
            }
          }
        },
      ),
    );
  });
});

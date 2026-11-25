/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import {
  FALLEN_DELAY_MS,
  clearFallen,
  createFallen,
  fallenView,
  flashLevel,
  recordDestroyed,
  stepFallen,
} from "../../../src/client/fallen/timing.js";
import type { FallenState } from "../../../src/client/fallen/timing.js";
import { EXPLOSION_DURATION_MS } from "../../../src/client/board/defenseConfig.js";
import {
  createFlashBudget,
  flashesPerWindow,
  reserveRate,
} from "../../../src/client/status/flashBudget.js";
import {
  CROSSFADE_MS,
  FALLEN_FLASH_PEAK,
  FALLEN_HOLD_MS,
  FALLEN_MAX_LAG_MS,
  FALLEN_MIN_SPACING_MS,
  FALLEN_QUEUE_CAP,
  FLASH_BUDGET_PER_S,
} from "../../../src/client/tuning.js";
const total = (s: FallenState, now: number): number => {
  const v = fallenView(s, now);
  return (v.incoming?.opacity ?? 0) + (v.outgoing?.opacity ?? 0);
};
describe("The Fallen panel constants (R12.2-R12.4, R12.9)", () => {
  it("match the contract", () => {
    expect(FALLEN_QUEUE_CAP).toBe(3);
    expect(FALLEN_MAX_LAG_MS).toBe(2000);
    expect(FALLEN_MIN_SPACING_MS).toBe(1000);
    expect(CROSSFADE_MS).toBe(400);
    expect(FALLEN_DELAY_MS).toBe(EXPLOSION_DURATION_MS);
    expect(FALLEN_FLASH_PEAK).toBeLessThan(1);
  });
  it("the flash rises and falls, never reaching full white", () => {
    expect(flashLevel(-1)).toBe(0);
    expect(flashLevel(0)).toBe(0);
    for (let t = 0; t < 400; t += 5) expect(flashLevel(t)).toBeLessThanOrEqual(FALLEN_FLASH_PEAK);
    expect(flashLevel(1000)).toBe(0);
  });
});
describe("The Fallen panel timing", () => {
  it("shows a face after the explosion, holds it, then fades out over CROSSFADE_MS", () => {
    const s = createFallen();
    recordDestroyed(s, 7, 0, true);
    stepFallen(s, FALLEN_DELAY_MS - 1, false);
    expect(s.current).toBeUndefined();
    stepFallen(s, FALLEN_DELAY_MS, false);
    expect(s.current?.faceIndex).toBe(7);
    expect(fallenView(s, FALLEN_DELAY_MS).incoming?.opacity).toBe(0);
    expect(fallenView(s, FALLEN_DELAY_MS + CROSSFADE_MS).incoming?.opacity).toBe(1);
    const fadeAt = FALLEN_DELAY_MS + FALLEN_HOLD_MS;
    stepFallen(s, fadeAt, false);
    expect(fallenView(s, fadeAt + CROSSFADE_MS / 2).incoming?.opacity).toBeCloseTo(0.5);
    stepFallen(s, fadeAt + CROSSFADE_MS, false);
    expect(s.current).toBeUndefined();
    expect(s.confirmedHits).toBe(1);
  });
  it("crossfades the next face in as the last fades out, adding to 1", () => {
    const s = createFallen();
    recordDestroyed(s, 1, 0, true);
    recordDestroyed(s, 2, 10, true);
    stepFallen(s, 500, false);
    stepFallen(s, 1499, false);
    expect(s.current?.faceIndex).toBe(1);
    stepFallen(s, 1500, false);
    expect(s.current?.faceIndex).toBe(2);
    for (let t = 1500; t <= 1900; t += 50) {
      const v = fallenView(s, t);
      expect(v.outgoing?.faceIndex ?? 1).toBe(1);
      expect(total(s, t)).toBeCloseTo(1, 12);
    }
  });
  it("reduced motion: no flash, the fades stay (R12.5, R12.9)", () => {
    const s = createFallen();
    recordDestroyed(s, 1, 0, true);
    stepFallen(s, 500, true);
    expect(s.current?.flash).toBe(false);
    expect(fallenView(s, 600).incoming?.flash).toBe(0);
    expect(fallenView(s, 700).incoming?.opacity).toBeCloseTo(0.5);
  });
  it("the cap drops the oldest; Confirmed hits still counts every destruction", () => {
    const s = createFallen();
    for (let i = 0; i < 5; i++) recordDestroyed(s, i, 0, true);
    expect(s.queue.map((e) => e.faceIndex)).toEqual([2, 3, 4]);
    expect(s.confirmedHits).toBe(5);
  });
  it("with Halloween mode off, nothing is queued but the count still rises; clear keeps it", () => {
    const s = createFallen();
    recordDestroyed(s, 1, 0, false);
    expect(s.queue).toHaveLength(0);
    recordDestroyed(s, 2, 0, true);
    clearFallen(s);
    expect(s.queue).toHaveLength(0);
    expect(s.current).toBeUndefined();
    expect(s.confirmedHits).toBe(2);
  });
});
/** A simulated run: destructions at random frames, a HUD pulse rate, the shared budget. */
const runArb = fc.record({
  frames: fc.array(
    fc.record({
      dt: fc.integer({ min: 1, max: 120 }),
      kills: fc.integer({ min: 0, max: 4 }),
      hudLevel: fc.constantFrom(0, 1, 1.5, 2),
    }),
    { minLength: 1, maxLength: 400 },
  ),
  reduced: fc.boolean(),
});
interface Shown {
  shownAt: number;
  destroyedAt: number;
  flash: boolean;
}
function simulate(
  run: { frames: { dt: number; kills: number; hudLevel: number }[]; reduced: boolean },
  each: (s: FallenState, now: number, hudReserved: number, shows: Shown[]) => void,
): { s: FallenState; shows: Shown[]; kills: number } {
  const s = createFallen();
  const budget = createFlashBudget();
  const shows: Shown[] = [];
  let now = 0;
  let kills = 0;
  let face = 0;
  // Settle long enough for every face to show or drop and the last one to fade out.
  const tail = Array.from({ length: 60 }, () => ({ dt: 100, kills: 0, hudLevel: 0 }));
  for (const f of [...run.frames, ...tail]) {
    now += f.dt;
    const hud = reserveRate(budget, "hud-pulse", f.hudLevel, now);
    for (let k = 0; k < f.kills; k++) {
      recordDestroyed(s, face++, now, true);
      kills += 1;
      expect(s.queue.length).toBeLessThanOrEqual(FALLEN_QUEUE_CAP);
    }
    const before = s.current?.shownAt;
    stepFallen(s, now, run.reduced, budget);
    const c = s.current;
    if (c && c.shownAt !== before)
      shows.push({ shownAt: c.shownAt, destroyedAt: c.destroyedAt, flash: c.flash });
    each(s, now, flashesPerWindow(hud), shows);
  }
  return { s, shows, kills };
}
describe("The Fallen panel properties (R12.3, R12.4, R12.8, R12.9)", () => {
  it("property: the queue never holds more than 3 faces", () => {
    fc.assert(
      fc.property(runArb, (run) => {
        simulate(run, (s) => expect(s.queue.length).toBeLessThanOrEqual(FALLEN_QUEUE_CAP));
      }),
    );
  });
  it("property: no face is shown later than 2 s after its destruction, or before the explosion ends", () => {
    fc.assert(
      fc.property(runArb, (run) => {
        const { shows } = simulate(run, () => undefined);
        for (const sh of shows) {
          expect(sh.shownAt - sh.destroyedAt).toBeLessThanOrEqual(FALLEN_MAX_LAG_MS);
          expect(sh.shownAt - sh.destroyedAt).toBeGreaterThanOrEqual(FALLEN_DELAY_MS);
        }
      }),
    );
  });
  it("property: faces are never shown less than 1 s apart", () => {
    fc.assert(
      fc.property(runArb, (run) => {
        const { shows } = simulate(run, () => undefined);
        for (let i = 1; i < shows.length; i++)
          expect((shows[i]?.shownAt ?? 0) - (shows[i - 1]?.shownAt ?? 0)).toBeGreaterThanOrEqual(
            FALLEN_MIN_SPACING_MS,
          );
      }),
    );
  });
  it("property: panel flashes plus HUD pulses never exceed 3 in any second; none under reduced motion", () => {
    fc.assert(
      fc.property(runArb, (run) => {
        simulate(run, (_s, now, hudReserved, shows) => {
          const recent = shows.filter((sh) => sh.flash && sh.shownAt > now - 1000).length;
          expect(recent + hudReserved).toBeLessThanOrEqual(FLASH_BUDGET_PER_S);
          if (run.reduced) expect(shows.every((sh) => !sh.flash)).toBe(true);
        });
      }),
    );
  });
  it("property: crossfade opacities add to 1, and the panel never goes blank while a face waits", () => {
    fc.assert(
      fc.property(runArb, (run) => {
        let prevTotal = 0;
        let prevWaiting = false;
        simulate(run, (s, now) => {
          const v = fallenView(s, now);
          const t = total(s, now);
          if (v.incoming && v.outgoing) expect(t).toBeCloseTo(1, 9);
          expect(t).toBeLessThanOrEqual(1 + 1e-9);
          if (prevTotal > 0 && prevWaiting) expect(t).toBeGreaterThan(0);
          for (const l of [v.incoming, v.outgoing])
            if (l) expect(l.flash).toBeLessThanOrEqual(FALLEN_FLASH_PEAK);
          prevTotal = t;
          prevWaiting = s.queue.length > 0;
        });
      }),
    );
  });
  it("property: dropped faces never change a counter; Confirmed hits equals destructions", () => {
    fc.assert(
      fc.property(runArb, (run) => {
        const { s, shows, kills } = simulate(run, () => undefined);
        expect(s.confirmedHits).toBe(kills);
        expect(shows.length).toBeLessThanOrEqual(kills);
        expect(s.current).toBeUndefined();
        expect(s.queue).toHaveLength(0);
      }),
    );
  });
});

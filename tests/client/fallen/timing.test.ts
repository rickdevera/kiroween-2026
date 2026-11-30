/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import {
  FALLEN_DELAY_MS,
  cellFlash,
  cellFor,
  countText,
  createFallen,
  flashLevel,
  gridShape,
  nextCount,
  recordDestroyed,
  stepFallen,
} from "../../../src/client/fallen/timing.js";
import { EXPLOSION_DURATION_MS } from "../../../src/client/board/defenseConfig.js";
import {
  createFlashBudget,
  flashesInUse,
  flashesPerWindow,
  reserveRate,
} from "../../../src/client/status/flashBudget.js";
import {
  FALLEN_CELL_PX,
  FALLEN_COUNT_MAX,
  FALLEN_FLASH_MS,
  FALLEN_FLASH_PEAK,
  FALLEN_FONT_PX,
  FLASH_BUDGET_PER_S,
} from "../../../src/client/tuning.js";
import * as tuning from "../../../src/client/tuning.js";

describe("Whacked! panel constants (R12.2-R12.6)", () => {
  it("match the contract", () => {
    expect(FALLEN_COUNT_MAX).toBe(999);
    expect(FALLEN_CELL_PX).toBe(40);
    expect(FALLEN_FONT_PX).toBeGreaterThanOrEqual(9);
    expect(FALLEN_FONT_PX).toBe(9);
    expect(FALLEN_DELAY_MS).toBe(EXPLOSION_DURATION_MS);
    expect(FALLEN_FLASH_PEAK).toBeGreaterThan(0);
    expect(FALLEN_FLASH_PEAK).toBeLessThan(1);
  });
  it("has no queue, spacing, crossfade or hold constants any more (R12.9)", () => {
    const names = Object.keys(tuning);
    for (const gone of [
      "FALLEN_QUEUE_CAP",
      "FALLEN_MAX_LAG_MS",
      "FALLEN_MIN_SPACING_MS",
      "CROSSFADE_MS",
      "FALLEN_HOLD_MS",
    ])
      expect(names).not.toContain(gone);
  });
  it("the flash rises and falls, never reaching full white", () => {
    expect(flashLevel(-1)).toBe(0);
    expect(flashLevel(0)).toBe(0);
    for (let t = 0; t < FALLEN_FLASH_MS; t += 5)
      expect(flashLevel(t)).toBeLessThanOrEqual(FALLEN_FLASH_PEAK);
    expect(flashLevel(FALLEN_FLASH_MS / 2)).toBeCloseTo(FALLEN_FLASH_PEAK);
    expect(flashLevel(FALLEN_FLASH_MS)).toBe(0);
  });
});

describe("Whacked! panel counts", () => {
  it("rolls over after 999 and shows exactly 3 digits (R12.3)", () => {
    expect(nextCount(0)).toBe(1);
    expect(nextCount(998)).toBe(999);
    expect(nextCount(999)).toBe(0);
    expect(countText(0)).toBe("000");
    expect(countText(7)).toBe("007");
    expect(countText(42)).toBe("042");
    expect(countText(999)).toBe("999");
  });
  it("the cell is faceIndex mod the face count; no faces means no cell (R12.2, R4.5)", () => {
    expect(cellFor(0, 10)).toBe(0);
    expect(cellFor(13, 10)).toBe(3);
    expect(cellFor(undefined, 10)).toBeUndefined();
    expect(cellFor(4, 0)).toBeUndefined();
  });
  it("lays the grid out as 2 columns and ceil(n / 2) rows (R12.1)", () => {
    expect(gridShape(10)).toEqual({ columns: 2, rows: 5 });
    expect(gridShape(9)).toEqual({ columns: 2, rows: 5 });
    expect(gridShape(1)).toEqual({ columns: 2, rows: 1 });
    expect(gridShape(0)).toEqual({ columns: 2, rows: 0 });
  });
  it("starts at 0 for every manifest face, one cell per face (R12.1, R12.3)", () => {
    const s = createFallen(10);
    expect(s.counts).toEqual(Array.from({ length: 10 }, () => 0));
    expect(s.confirmedHits).toBe(0);
  });
  it("changes the count EXPLOSION_DURATION_MS after the destruction; Confirmed hits at once", () => {
    const s = createFallen(4);
    recordDestroyed(s, 6, 100);
    expect(s.confirmedHits).toBe(1);
    expect(stepFallen(s, 100 + EXPLOSION_DURATION_MS - 1, false).changed).toEqual([]);
    expect(s.counts).toEqual([0, 0, 0, 0]);
    expect(stepFallen(s, 100 + EXPLOSION_DURATION_MS, false).changed).toEqual([2]);
    expect(s.counts).toEqual([0, 0, 1, 0]);
  });
  it("a destruction with no face adds to Confirmed hits only (R12.2)", () => {
    const s = createFallen(4);
    recordDestroyed(s, undefined, 0);
    stepFallen(s, 10_000, false);
    expect(s.counts).toEqual([0, 0, 0, 0]);
    expect(s.confirmedHits).toBe(1);
  });
  it("counts while the panel is hidden, but flashes nothing then (R12.2)", () => {
    const s = createFallen(2);
    const budget = createFlashBudget();
    recordDestroyed(s, 1, 0);
    const r = stepFallen(s, 1000, false, budget, false);
    expect(r.changed).toEqual([1]);
    expect(r.flashed).toEqual([]);
    expect(s.counts).toEqual([0, 1]);
    expect(flashesInUse(budget, 1000)).toBe(0);
  });
  it("a changed cell flashes when the budget allows, below full white (R12.4)", () => {
    const s = createFallen(2);
    const budget = createFlashBudget();
    recordDestroyed(s, 0, 0);
    const at = FALLEN_DELAY_MS;
    expect(stepFallen(s, at, false, budget).flashed).toEqual([0]);
    expect(cellFlash(s, 0, at + FALLEN_FLASH_MS / 2)).toBeCloseTo(FALLEN_FLASH_PEAK);
    expect(cellFlash(s, 0, at + FALLEN_FLASH_MS)).toBe(0);
    expect(cellFlash(s, 1, at + FALLEN_FLASH_MS / 2)).toBe(0);
  });
  it("a spent budget changes the count with no flash (R12.4)", () => {
    const s = createFallen(2);
    const budget = createFlashBudget();
    reserveRate(budget, "hud-pulse", FLASH_BUDGET_PER_S, 0);
    recordDestroyed(s, 0, 0);
    const r = stepFallen(s, FALLEN_DELAY_MS, false, budget);
    expect(r.changed).toEqual([0]);
    expect(r.flashed).toEqual([]);
    expect(s.counts[0]).toBe(1);
  });
  it("reduced motion: only the number changes, the budget is not asked (R12.5)", () => {
    const s = createFallen(2);
    const budget = createFlashBudget();
    recordDestroyed(s, 0, 0);
    const r = stepFallen(s, FALLEN_DELAY_MS, true, budget);
    expect(r.changed).toEqual([0]);
    expect(r.flashed).toEqual([]);
    expect(flashesInUse(budget, FALLEN_DELAY_MS)).toBe(0);
    expect(cellFlash(s, 0, FALLEN_DELAY_MS + 10)).toBe(0);
  });
  it("Confirmed hits does not roll over (R12.7)", () => {
    const s = createFallen(1);
    for (let i = 0; i < 1500; i++) recordDestroyed(s, 0, 0);
    stepFallen(s, FALLEN_DELAY_MS, true);
    expect(s.confirmedHits).toBe(1500);
    expect(s.counts[0]).toBe(500);
  });
});

/** A simulated run: destructions at random frames with random faces, a HUD pulse rate, one budget. */
const runArb = fc.record({
  faceCount: fc.integer({ min: 0, max: 12 }),
  frames: fc.array(
    fc.record({
      dt: fc.integer({ min: 1, max: 120 }),
      kills: fc.array(fc.option(fc.integer({ min: 0, max: 500 }), { nil: undefined }), {
        maxLength: 4,
      }),
      hudLevel: fc.constantFrom(0, 1, 1.5, 2),
    }),
    { minLength: 1, maxLength: 300 },
  ),
  reduced: fc.boolean(),
  shown: fc.boolean(),
});
type Run = typeof runArb extends fc.Arbitrary<infer T> ? T : never;
interface Step {
  now: number;
  changed: number[];
  flashed: number[];
  room: number;
  hudReserved: number;
  counts: number[];
}
function simulate(run: Run): {
  steps: Step[];
  kills: (number | undefined)[];
  s: ReturnType<typeof createFallen>;
} {
  const s = createFallen(run.faceCount);
  const budget = createFlashBudget();
  const steps: Step[] = [];
  const kills: (number | undefined)[] = [];
  let now = 0;
  // Settle long enough for every pending count to land.
  const tail = Array.from({ length: 10 }, () => ({ dt: 100, kills: [], hudLevel: 0 }));
  for (const f of [...run.frames, ...tail]) {
    now += f.dt;
    const hud = reserveRate(budget, "hud-pulse", f.hudLevel, now);
    for (const k of f.kills) {
      recordDestroyed(s, k, now);
      kills.push(k);
    }
    const room = FLASH_BUDGET_PER_S - flashesInUse(budget, now);
    const r = stepFallen(s, now, run.reduced, budget, run.shown);
    steps.push({
      now,
      changed: r.changed,
      flashed: r.flashed,
      room,
      hudReserved: flashesPerWindow(hud),
      counts: [...s.counts],
    });
  }
  return { steps, kills, s };
}

describe("Whacked! panel properties (R12.2-R12.5, R12.7)", () => {
  it("property: every destruction with a face index adds 1 to exactly one cell", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 12 }),
        fc.array(fc.integer({ min: 0, max: 998 }), { minLength: 1, maxLength: 12 }),
        fc.integer({ min: 0, max: 10_000 }),
        (n, start, faceIndex) => {
          const s = createFallen(n);
          for (let i = 0; i < n; i++) s.counts[i] = start[i % start.length] ?? 0;
          const before = [...s.counts];
          recordDestroyed(s, faceIndex, 0);
          stepFallen(s, FALLEN_DELAY_MS, true);
          const diffs = s.counts.map((c, i) => c - (before[i] ?? 0));
          expect(diffs.filter((d) => d !== 0)).toEqual([1]);
          expect(diffs[faceIndex % n]).toBe(1);
        },
      ),
    );
  });
  it("property: each count stays in 0..999, and the count after 999 is 0", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: FALLEN_COUNT_MAX }),
        fc.integer({ min: 0, max: 3000 }),
        (start, k) => {
          const s = createFallen(1);
          s.counts[0] = start;
          let prev = start;
          for (let i = 0; i < k; i++) {
            recordDestroyed(s, 0, i);
            stepFallen(s, i + FALLEN_DELAY_MS, true);
            const c = s.counts[0] ?? -1;
            expect(c).toBeGreaterThanOrEqual(0);
            expect(c).toBeLessThanOrEqual(FALLEN_COUNT_MAX);
            expect(c).toBe(prev === FALLEN_COUNT_MAX ? 0 : prev + 1);
            prev = c;
          }
          expect(s.counts[0]).toBe((start + k) % (FALLEN_COUNT_MAX + 1));
        },
      ),
      { numRuns: 50 },
    );
  });
  it("property: each shown count is exactly 3 digits, 000 to 999", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: FALLEN_COUNT_MAX }), (n) => {
        const t = countText(n);
        expect(t).toMatch(/^\d{3}$/);
        expect(Number(t)).toBe(n);
        expect(countText(nextCount(n))).toMatch(/^\d{3}$/);
      }),
    );
  });
  it("property: the cell count equals that face's destructions mod 1000; Confirmed hits equals all destructions", () => {
    fc.assert(
      fc.property(runArb, (run) => {
        const { s, kills } = simulate(run);
        expect(s.counts).toHaveLength(run.faceCount);
        for (let cell = 0; cell < run.faceCount; cell++) {
          const n = kills.filter((k) => k !== undefined && k % run.faceCount === cell).length;
          expect(s.counts[cell]).toBe(n % (FALLEN_COUNT_MAX + 1));
        }
        expect(s.confirmedHits).toBe(kills.length);
      }),
    );
  });
  it("property: a cell flashes only when the budget allows, and never under reduced motion or hidden", () => {
    fc.assert(
      fc.property(runArb, (run) => {
        const { steps } = simulate(run);
        for (const st of steps) {
          for (const c of st.flashed) expect(st.changed).toContain(c);
          if (run.reduced || !run.shown) expect(st.flashed).toEqual([]);
          else expect(st.flashed.length).toBe(Math.min(st.changed.length, Math.max(0, st.room)));
        }
      }),
    );
  });
  it("property: cell flashes plus HUD pulses never exceed 3 in any second", () => {
    fc.assert(
      fc.property(runArb, (run) => {
        const { steps } = simulate(run);
        const grants: number[] = [];
        for (const st of steps) {
          for (let i = 0; i < st.flashed.length; i++) grants.push(st.now);
          const recent = grants.filter((t) => t > st.now - 1000).length;
          expect(recent + st.hudReserved).toBeLessThanOrEqual(FLASH_BUDGET_PER_S);
        }
      }),
    );
  });
  it("property: a cell's flash is always below full white", () => {
    fc.assert(
      fc.property(runArb, fc.integer({ min: 0, max: 400 }), (run, dt) => {
        const { s, steps } = simulate(run);
        const end = steps[steps.length - 1]?.now ?? 0;
        for (let cell = 0; cell < run.faceCount; cell++) {
          const f = cellFlash(s, cell, end + dt);
          expect(f).toBeGreaterThanOrEqual(0);
          expect(f).toBeLessThan(1);
          expect(f).toBeLessThanOrEqual(FALLEN_FLASH_PEAK);
        }
      }),
    );
  });
});

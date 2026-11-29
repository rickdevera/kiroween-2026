/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import {
  alertCue,
  createAlertDisplay,
  threatLevelLabel,
  updateAlert,
} from "../../../src/client/status/alert.js";
import {
  createFlashBudget,
  flashesInUse,
  tryFlash,
} from "../../../src/client/status/flashBudget.js";
import { hudLabel, hudText } from "../../../src/client/status/hud.js";
import {
  createStatus,
  threatLevelFor,
  recordEvent,
  snapshot,
} from "../../../src/client/status/status.js";
import type { ThreatLevel } from "../../../src/client/status/status.js";
import {
  ALERT_HOLD_MS,
  FLASH_BUDGET_PER_S,
  PULSE_RATE_LEVEL_1,
  PULSE_RATE_LEVEL_2,
  PULSE_RATE_MAX,
} from "../../../src/client/tuning.js";
const level = fc.constantFrom<ThreatLevel>(1, 2, 3, 4, 5);
describe("alert label and cue (R6.5)", () => {
  it("names every level", () => {
    expect([5, 4, 3, 2, 1].map((l) => threatLevelLabel(l as ThreatLevel))).toEqual([
      "Threat Level 5: CALM",
      "Threat Level 4: GUARDED",
      "Threat Level 3: ALERT",
      "Threat Level 2: ELEVATED",
      "Threat Level 1: CRITICAL",
    ]);
  });
  it("the HUD text and accessible name carry the label", () => {
    const s = createStatus();
    recordEvent(s, 1, "blocked");
    const snap = snapshot(s, 2);
    expect(snap.threatLevel).toBe(1);
    expect(hudText(snap)).toContain("Threat Level 1: CRITICAL");
    expect(hudLabel(snap)).toContain("Threat Level 1: CRITICAL");
  });
  it("levels 2 and 1 have a border cue, other levels none", () => {
    expect(alertCue(1)).toBe("critical");
    expect(alertCue(2)).toBe("elevated");
    for (const l of [3, 4, 5] as ThreatLevel[]) expect(alertCue(l)).toBe("none");
  });
});
describe("alert pulse and hold (R6.6, R6.7)", () => {
  it("constants match the contract", () => {
    expect(ALERT_HOLD_MS).toBe(2000);
    expect(PULSE_RATE_LEVEL_2).toBe(1);
    expect(PULSE_RATE_LEVEL_1).toBe(1.5);
    expect(PULSE_RATE_MAX).toBe(2);
    expect(FLASH_BUDGET_PER_S).toBe(3);
  });
  it("starts the pulse only after the level has been 2 for ALERT_HOLD_MS, at 1 per second", () => {
    const d = createAlertDisplay();
    updateAlert(d, 5, 0, false);
    expect(updateAlert(d, 2, 1000, false).pulseRate).toBe(0);
    expect(updateAlert(d, 2, 2999, false).pulseRate).toBe(0);
    expect(updateAlert(d, 2, 3000, false).pulseRate).toBe(1);
  });
  it("pulses at 1.5 per second at level 1", () => {
    const d = createAlertDisplay();
    updateAlert(d, 1, 0, false);
    expect(updateAlert(d, 1, ALERT_HOLD_MS, false).pulseRate).toBe(1.5);
  });
  it("the cue and label change at once; only the pulse waits", () => {
    const d = createAlertDisplay();
    updateAlert(d, 5, 0, false);
    const v = updateAlert(d, 1, 10, false);
    expect(v.label).toBe("Threat Level 1: CRITICAL");
    expect(v.cue).toBe("critical");
    expect(v.pulseRate).toBe(0);
  });
  it("stops the pulse only after the level has been above 2 for ALERT_HOLD_MS", () => {
    const d = createAlertDisplay();
    updateAlert(d, 2, 0, false);
    expect(updateAlert(d, 2, 2000, false).pulseRate).toBe(1);
    const v = updateAlert(d, 3, 2500, false);
    expect(v.label).toBe("Threat Level 3: ALERT");
    expect(v.cue).toBe("none");
    expect(v.pulseRate).toBe(1);
    expect(updateAlert(d, 4, 4499, false).pulseRate).toBe(1);
    expect(updateAlert(d, 4, 4500, false).pulseRate).toBe(0);
  });
  it("a short dip above 2 does not stop the pulse; a short spike does not start it", () => {
    const d = createAlertDisplay();
    updateAlert(d, 2, 0, false);
    updateAlert(d, 2, 2000, false);
    updateAlert(d, 3, 2100, false);
    expect(updateAlert(d, 2, 3000, false).pulseRate).toBe(1);
    const e = createAlertDisplay();
    updateAlert(e, 4, 0, false);
    updateAlert(e, 1, 100, false);
    updateAlert(e, 4, 1500, false);
    expect(updateAlert(e, 4, 5000, false).pulseRate).toBe(0);
  });
  it("a move from 2 to 1 changes the rate after the hold", () => {
    const d = createAlertDisplay();
    updateAlert(d, 2, 0, false);
    updateAlert(d, 2, 2000, false);
    expect(updateAlert(d, 1, 2500, false).pulseRate).toBe(1);
    expect(updateAlert(d, 1, 4500, false).pulseRate).toBe(1.5);
  });
  it("reduced motion gives no pulse and keeps the border cue", () => {
    const d = createAlertDisplay();
    updateAlert(d, 1, 0, true);
    const v = updateAlert(d, 1, 5000, true);
    expect(v.pulseRate).toBe(0);
    expect(v.cue).toBe("critical");
    expect(updateAlert(d, 1, 5500, false).pulseRate).toBe(1.5);
  });
  it("announces a level change once, not on later updates or pulses, and not at start", () => {
    const d = createAlertDisplay();
    expect(updateAlert(d, 5, 0, false).announce).toBeUndefined();
    expect(updateAlert(d, 2, 100, false).announce).toBe("Threat Level 2: ELEVATED");
    for (let t = 200; t < 6000; t += 250)
      expect(updateAlert(d, 2, t, false).announce).toBeUndefined();
    expect(updateAlert(d, 3, 6000, false).announce).toBe("Threat Level 3: ALERT");
  });
});
const steps = fc.array(
  fc.record({
    level,
    dt: fc.integer({ min: 0, max: 3000 }),
    reduced: fc.boolean(),
    flash: fc.boolean(),
  }),
  { maxLength: 80 },
);
describe("alert properties (R6.3, R6.6, R6.7, R12.4)", () => {
  it("the pulse rate never exceeds PULSE_RATE_MAX, and the shared budget stays within 3 per second", () => {
    fc.assert(
      fc.property(steps, (seq) => {
        const d = createAlertDisplay();
        const budget = createFlashBudget();
        let now = 0;
        for (const s of seq) {
          now += s.dt;
          const v = updateAlert(d, s.level, now, s.reduced, budget);
          expect(v.pulseRate).toBeGreaterThanOrEqual(0);
          expect(v.pulseRate).toBeLessThanOrEqual(PULSE_RATE_MAX);
          if (s.reduced) expect(v.pulseRate).toBe(0);
          if (s.flash) tryFlash(budget, now);
          expect(flashesInUse(budget, now)).toBeLessThanOrEqual(FLASH_BUDGET_PER_S);
        }
      }),
    );
  });
  it("the hold never changes the computed level", () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.integer({ min: 0, max: 3000 }), fc.boolean()), { maxLength: 100 }),
        (events) => {
          const plain = createStatus();
          const shown = createStatus();
          const d = createAlertDisplay();
          let t = 0;
          for (const [dt, blocked] of events) {
            t += dt;
            const st = blocked ? "blocked" : "allowed";
            recordEvent(plain, t, st);
            recordEvent(shown, t, st);
            const computed = snapshot(shown, t).threatLevel;
            const v = updateAlert(d, computed, t, false);
            expect(v.level).toBe(computed);
            expect(v.label).toBe(threatLevelLabel(computed));
            expect(snapshot(shown, t).threatLevel).toBe(snapshot(plain, t).threatLevel);
          }
        },
      ),
    );
  });
  it("a higher block rate never gives a calmer level, on the HUD as in the status engine", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (a, b) => {
          const [lo, hi] = a <= b ? [a, b] : [b, a];
          const vLo = updateAlert(createAlertDisplay(), threatLevelFor(lo), 0, false);
          const vHi = updateAlert(createAlertDisplay(), threatLevelFor(hi), 0, false);
          expect(vHi.level).toBeLessThanOrEqual(vLo.level);
        },
      ),
    );
  });
});

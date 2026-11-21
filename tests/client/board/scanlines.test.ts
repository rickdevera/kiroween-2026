/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  barPhase,
  createScanlines,
  scanlineLook,
  stepBar,
  triggerFlicker,
} from "../../../src/client/board/scanlines.js";
import { frameFlicker } from "../../../src/client/board/boardSound.js";
import {
  AUTO_FLICKER_STRENGTH,
  FLICKER_MIN_GAP_MS,
  HIT_FLICKER_STRENGTH,
  HUM_CYCLE_SECONDS,
  SCANLINE_OPACITY,
  SURGE_MS,
} from "../../../src/client/scanlineConfig.js";
import { HUM_SWELL_S } from "../../../src/client/audio/sounds.js";
const counts = (score: number, shot: number, detonated: number) => ({ score, shot, detonated });
describe("scanline shared cycle (R9.4, R8.13)", () => {
  it("the hum swell reads HUM_CYCLE_SECONDS, which is 20", () => {
    expect(HUM_CYCLE_SECONDS).toBe(20);
    expect(HUM_SWELL_S).toBe(HUM_CYCLE_SECONDS);
  });
  it("one bar sweep takes HUM_CYCLE_SECONDS", () => {
    const s = createScanlines();
    stepBar(s, (HUM_CYCLE_SECONDS * 1000) / 4, true);
    expect(barPhase(s)).toBeCloseTo(0.25);
    stepBar(s, (HUM_CYCLE_SECONDS * 1000 * 3) / 4, true);
    expect(barPhase(s)).toBeCloseTo(0);
  });
});
describe("rolling bar start and pause (R9.4)", () => {
  it("shows no bar before the hum starts", () => {
    const s = createScanlines();
    stepBar(s, 5000, false);
    expect(scanlineLook(s, 0, false).bar).toBeNull();
    expect(scanlineLook(s, 0, false).lineAlpha).toBe(SCANLINE_OPACITY);
  });
  it("starts with the hum, pauses while it is off, and resumes when it is on", () => {
    const s = createScanlines();
    stepBar(s, 2000, true);
    const at = barPhase(s);
    expect(scanlineLook(s, 0, false).bar).not.toBeNull();
    stepBar(s, 7000, false);
    expect(barPhase(s)).toBe(at);
    expect(scanlineLook(s, 0, false).bar?.phase).toBe(at);
    stepBar(s, 2000, true);
    expect(barPhase(s)).toBeCloseTo(4000 / (HUM_CYCLE_SECONDS * 1000));
  });
});
describe("scanline flicker (R9.5)", () => {
  it("fires at most once per minimum gap", () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 400 }), { maxLength: 60 }), (gaps) => {
        const s = createScanlines();
        let t = 1000;
        const accepted: number[] = [];
        for (const g of gaps) {
          t += g;
          if (triggerFlicker(s, t, g % 2 ? "hit" : "auto")) accepted.push(t);
        }
        for (let i = 1; i < accepted.length; i++)
          expect(accepted[i]! - accepted[i - 1]!).toBeGreaterThanOrEqual(FLICKER_MIN_GAP_MS);
      }),
    );
  });
  it("surges about 100 ms with a blip, and the auto-detonation flicker is lighter", () => {
    const hit = createScanlines();
    const auto = createScanlines();
    stepBar(hit, 1000, true);
    stepBar(auto, 1000, true);
    triggerFlicker(hit, 500, "hit");
    triggerFlicker(auto, 500, "auto");
    expect(AUTO_FLICKER_STRENGTH).toBeLessThan(HIT_FLICKER_STRENGTH);
    const h = scanlineLook(hit, 500, false);
    const a = scanlineLook(auto, 500, false);
    expect(h.lineAlpha).toBeGreaterThan(a.lineAlpha);
    expect(a.lineAlpha).toBeGreaterThan(SCANLINE_OPACITY);
    expect(h.bar!.alpha).toBeGreaterThan(a.bar!.alpha);
    expect(h.blipAlpha).toBeGreaterThan(a.blipAlpha);
    expect(a.blipAlpha).toBeGreaterThan(0);
    // Blip is gone after two frames; surge is gone after SURGE_MS.
    expect(scanlineLook(hit, 540, false).blipAlpha).toBe(0);
    expect(scanlineLook(hit, 540, false).lineAlpha).toBeGreaterThan(SCANLINE_OPACITY);
    expect(scanlineLook(hit, 500 + SURGE_MS, false).lineAlpha).toBe(SCANLINE_OPACITY);
  });
  it("follows the Explosion events from the counters, with no input from mute or the sound option", () => {
    // frameFlicker takes only the counters: there is no mute or option to pass.
    expect(frameFlicker.length).toBe(2);
    expect(frameFlicker(counts(0, 0, 0), counts(1, 1, 0))).toBe("hit");
    expect(frameFlicker(counts(0, 0, 0), counts(0, 1, 0))).toBe("auto");
    expect(frameFlicker(counts(0, 0, 0), counts(0, 0, 1))).toBe("auto");
    expect(frameFlicker(counts(0, 0, 0), counts(1, 2, 1))).toBe("hit");
    expect(frameFlicker(counts(2, 3, 4), counts(2, 3, 4))).toBeNull();
  });
});
describe("scanlines under reduced motion (R9.6)", () => {
  it("shows static lines only: no bar, surge or blip", () => {
    const s = createScanlines();
    stepBar(s, 3000, true);
    triggerFlicker(s, 100, "hit");
    expect(scanlineLook(s, 100, true)).toEqual({
      lineAlpha: SCANLINE_OPACITY,
      bar: null,
      blipAlpha: 0,
    });
  });
});

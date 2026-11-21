/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import { createAudio, HUM_LEVEL } from "../../../src/client/audio/audio.js";
import { HUM_SWELL_S, HUM_TONE_S } from "../../../src/client/audio/sounds.js";
import { HUM_CYCLE_SECONDS } from "../../../src/client/scanlineConfig.js";
/** Any property is a chainable stub, so synthesis runs without a browser. */
function fakeContext(): AudioContext {
  const node = (): unknown =>
    new Proxy(function () {}, { get: () => node(), set: () => true, apply: () => node() });
  return new Proxy(
    {},
    {
      get: (_t, p) => {
        if (p === "currentTime") return 0;
        if (p === "sampleRate") return 100;
        if (p === "state") return "running";
        if (p === "resume") return () => Promise.resolve();
        return () => node();
      },
    },
  ) as unknown as AudioContext;
}
describe("ambient hum level and cycle (R8.13)", () => {
  it("is the earlier 0.504 raised by 2 dB", () => {
    expect(HUM_LEVEL).toBeCloseTo(0.6345, 4);
    expect(20 * Math.log10(HUM_LEVEL / 0.504)).toBeCloseTo(2, 10);
  });
  it("keeps the 20 s swell on the shared cycle and the 30 s tone cycle", () => {
    expect(HUM_SWELL_S).toBe(HUM_CYCLE_SECONDS);
    expect(HUM_SWELL_S).toBe(20);
    expect(HUM_TONE_S).toBe(30);
  });
  it("reports the hum playing only after the first action and while toggled on, mute aside", () => {
    const a = createAudio(fakeContext);
    expect(a.isHumPlaying()).toBe(false);
    a.start();
    expect(a.isHumPlaying()).toBe(true);
    a.setMuted(true);
    expect(a.isHumPlaying()).toBe(true);
    a.setHum(false);
    expect(a.isHumPlaying()).toBe(false);
    a.setHum(true);
    expect(a.isHumPlaying()).toBe(true);
  });
});

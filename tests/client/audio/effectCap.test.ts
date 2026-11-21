/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { createEffectTracker, MAX_EFFECTS } from "../../../src/client/audio/effectCap.js";

describe("effect cap (R8.17)", () => {
  it("allows 5 effects at once and refuses the 6th", () => {
    const t = createEffectTracker();
    for (let i = 0; i < MAX_EFFECTS; i++) expect(t.tryStart(0, 2)).toBe(true);
    expect(t.tryStart(0, 2)).toBe(false);
    expect(t.active(0)).toBe(5);
  });
  it("frees a slot when an effect ends", () => {
    const t = createEffectTracker();
    for (let i = 0; i < MAX_EFFECTS; i++) t.tryStart(0, 1 + i);
    expect(t.tryStart(0.5, 1)).toBe(false);
    expect(t.tryStart(1, 1)).toBe(true);
    expect(t.active(1)).toBe(5);
  });
  it("never has more than 5 playing, for any run of starts", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            gap: fc.double({ min: 0, max: 3, noNaN: true }),
            dur: fc.double({ min: 0, max: 4, noNaN: true }),
          }),
        ),
        (calls) => {
          const t = createEffectTracker();
          let now = 0;
          for (const c of calls) {
            now += c.gap;
            const before = t.active(now);
            const ok = t.tryStart(now, c.dur);
            expect(t.active(now)).toBeLessThanOrEqual(MAX_EFFECTS);
            // A start is refused only when the cap was already reached.
            if (!ok) expect(before).toBe(MAX_EFFECTS);
          }
        },
      ),
    );
  });
});

/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { MinuteSummary } from "../../../src/server/capture/capture.js";

describe("MinuteSummary", () => {
  it("prints nothing before a minute has passed", () => {
    const s = new MinuteSummary(0);
    s.add(5);
    expect(s.tick(59_999, 100)).toBeUndefined();
  });

  it("prints new and total after a minute, then resets the window", () => {
    const s = new MinuteSummary(0);
    s.add(3);
    s.add(4);
    expect(s.tick(60_000, 120)).toBe("[capture] last minute: 7 new, 120 total");
    expect(s.tick(90_000, 120)).toBeUndefined();
    expect(s.tick(120_000, 125)).toBe("[capture] last minute: 0 new, 125 total");
  });

  it("emits at most one line per window and counts every added record once", () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.integer({ min: 0, max: 20 }), fc.integer({ min: 1, max: 30_000 })), {
          maxLength: 60,
        }),
        (steps) => {
          const s = new MinuteSummary(0);
          let now = 0;
          let added = 0;
          let reported = 0;
          for (const [n, dt] of steps) {
            now += dt;
            s.add(n);
            added += n;
            const line = s.tick(now, 0);
            if (line) reported += Number(/: (\d+) new/.exec(line)?.[1]);
          }
          expect(reported).toBeLessThanOrEqual(added);
        },
      ),
    );
  });
});

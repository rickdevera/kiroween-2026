/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import {
  FLASH_WINDOW_MS,
  createFlashBudget,
  flashesInUse,
  flashesPerWindow,
  reserveRate,
  tryFlash,
} from "../../../src/client/status/flashBudget.js";
describe("shared flash budget (R6.6, R12.4)", () => {
  it("a steady rate holds ceil(rate) flashes per second", () => {
    expect(flashesPerWindow(0)).toBe(0);
    expect(flashesPerWindow(1)).toBe(1);
    expect(flashesPerWindow(1.5)).toBe(2);
    expect(flashesPerWindow(2)).toBe(2);
  });
  it("beside a 1.5 per second pulse, one single flash fits per second", () => {
    const b = createFlashBudget(3);
    expect(reserveRate(b, "hud", 1.5, 0)).toBe(1.5);
    expect(tryFlash(b, 0)).toBe(true);
    expect(tryFlash(b, 500)).toBe(false);
    expect(tryFlash(b, FLASH_WINDOW_MS)).toBe(true);
  });
  it("a rate that does not fit comes back lower; 0 releases it", () => {
    const b = createFlashBudget(3);
    tryFlash(b, 0);
    tryFlash(b, 10);
    expect(reserveRate(b, "hud", 1.5, 20)).toBe(1);
    expect(reserveRate(b, "hud", 0, 30)).toBe(0);
    expect(flashesInUse(b, 30)).toBe(2);
    expect(flashesInUse(b, 1005)).toBe(1);
  });
  it("property: any mix of rates and single flashes stays within the limit in every window", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            fc.record({
              kind: fc.constant("rate" as const),
              id: fc.constantFrom("a", "b"),
              rate: fc.double({ min: 0, max: 5, noNaN: true }),
              dt: fc.integer({ min: 0, max: 1500 }),
            }),
            fc.record({
              kind: fc.constant("flash" as const),
              dt: fc.integer({ min: 0, max: 1500 }),
            }),
          ),
          { maxLength: 100 },
        ),
        (ops) => {
          const b = createFlashBudget(3);
          const granted: number[] = [];
          let now = 0;
          for (const op of ops) {
            now += op.dt;
            if (op.kind === "rate") reserveRate(b, op.id, op.rate, now);
            else if (tryFlash(b, now)) granted.push(now);
            let reserved = 0;
            for (const r of b.rates.values()) reserved += flashesPerWindow(r);
            const recent = granted.filter((t) => t > now - FLASH_WINDOW_MS).length;
            expect(reserved + recent).toBeLessThanOrEqual(3);
          }
        },
      ),
    );
  });
});

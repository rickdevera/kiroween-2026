/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  WINDOW_MS,
  createStatus,
  threatLevelFor,
  recordScore,
  recordEvent,
  snapshot,
  statusLines,
} from "../../../src/client/status/status.js";

describe("Threat Level", () => {
  it("is 5 with an empty window", () => {
    expect(snapshot(createStatus(), 0).threatLevel).toBe(5);
  });
  it("never gets calmer as block rate rises (property)", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (a, b) => {
          const [lo, hi] = a <= b ? [a, b] : [b, a];
          return threatLevelFor(hi) <= threatLevelFor(lo);
        },
      ),
    );
  });
  it("uses the tuned floors: 5 below 0.10, 4 at 0.10, 3 at 0.20, 2 at 0.30, 1 at 0.50", () => {
    expect(threatLevelFor(0)).toBe(5);
    expect(threatLevelFor(0.099)).toBe(5);
    expect(threatLevelFor(0.1)).toBe(4);
    expect(threatLevelFor(0.199)).toBe(4);
    expect(threatLevelFor(0.2)).toBe(3);
    expect(threatLevelFor(0.299)).toBe(3);
    expect(threatLevelFor(0.3)).toBe(2);
    expect(threatLevelFor(0.499)).toBe(2);
    expect(threatLevelFor(0.5)).toBe(1);
    expect(threatLevelFor(1)).toBe(1);
  });
  it("always returns a level from 1 to 5, even for bad input", () => {
    for (const r of [NaN, -3, 7, Infinity]) {
      const d = threatLevelFor(r);
      expect(d).toBeGreaterThanOrEqual(1);
      expect(d).toBeLessThanOrEqual(5);
    }
  });
});

describe("rolling window", () => {
  it("drops events older than the window from the rate but keeps totals", () => {
    const s = createStatus();
    for (let i = 0; i < 10; i++) recordEvent(s, i, "blocked");
    recordEvent(s, WINDOW_MS + 100, "allowed");
    const snap = snapshot(s, WINDOW_MS + 100);
    expect(snap.blockRate).toBe(0);
    expect(snap.totals.blocked).toBe(10);
    expect(snap.totals.queries).toBe(11);
  });
  it("reports block rate inside the window", () => {
    const s = createStatus();
    recordEvent(s, 0, "blocked");
    recordEvent(s, 1, "blocked");
    recordEvent(s, 2, "blocked");
    recordEvent(s, 3, "allowed");
    expect(snapshot(s, 4).blockRate).toBe(0.75);
  });
});

describe("totals", () => {
  it("queries equals blocked plus allowed (property)", () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.integer({ min: 0, max: 5000 }), fc.boolean()), { maxLength: 100 }),
        (evs) => {
          const s = createStatus();
          let t = 0;
          for (const [dt, blocked] of evs) {
            t += dt;
            recordEvent(s, t, blocked ? "blocked" : "allowed");
          }
          const { totals } = snapshot(s, t);
          return (
            totals.queries === totals.blocked + totals.allowed && totals.queries === evs.length
          );
        },
      ),
    );
  });
  it("keeps the game score apart from the Pi-hole totals and Threat Level", () => {
    const s = createStatus();
    recordEvent(s, 0, "blocked");
    recordEvent(s, 1, "allowed");
    const before = snapshot(s, 2);
    recordScore(s);
    recordScore(s, 2);
    const after = snapshot(s, 2);
    expect(after.score).toBe(3);
    expect(after.totals).toEqual(before.totals);
    expect(after.threatLevel).toBe(before.threatLevel);
    expect(after.blockRate).toBe(before.blockRate);
  });
  it("formats plain text lines", () => {
    const lines = statusLines(snapshot(createStatus(), 0), false);
    expect(lines.join("\n")).toContain("Threat Level 5");
    expect(lines.join("\n")).toContain("Auto-defense OFF");
    expect(lines).toContain("Your hits 0");
    expect(lines.join("\n")).not.toContain("Game score");
  });
});

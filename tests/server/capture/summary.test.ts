/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { summarize, formatSummary } from "../../../src/server/capture/summary.js";
import type { CaptureRecord } from "../../../src/server/capture/capture.js";

const rec = (o: Partial<CaptureRecord>): CaptureRecord => ({
  id: "1",
  time: 1_700_000_000_000,
  domain: "ads.example.com",
  client: "laptop",
  status: "blocked",
  piholeStatus: "GRAVITY",
  ...o,
});
const norm = (d: string) => d.split(".").slice(-2).join(".");

describe("summarize", () => {
  it("handles an empty capture", () => {
    const s = summarize([], norm, () => false);
    expect(s.total).toBe(0);
    expect(s.blockedRatio).toBe(0);
    expect(s.peakPerMinute).toBeUndefined();
    expect(formatSummary(s)).toContain("Queries: 0");
  });

  it("counts ratio, statuses, domains, clients and coverage", () => {
    const t = 1_700_000_000_000;
    const s = summarize(
      [
        rec({ id: "1", time: t }),
        rec({ id: "2", time: t + 1000, domain: "track.other.net" }),
        rec({
          id: "3",
          time: t + 2000,
          status: "allowed",
          piholeStatus: "FORWARDED",
          domain: "good.org",
          client: "phone",
        }),
        rec({ id: "4", time: t + 3000, domain: "ads.example.com" }),
      ],
      norm,
      (d) => d === "example.com",
    );
    expect(s.blocked).toBe(3);
    expect(s.blockedRatio).toBeCloseTo(0.75);
    expect(s.statusBreakdown[0]).toEqual({ status: "GRAVITY", count: 3 });
    expect(s.distinctBlockedDomains).toBe(2);
    expect(s.topBlockedDomains[0]).toEqual({ domain: "ads.example.com", count: 2 });
    expect(s.topClients[0]).toEqual({ client: "laptop", count: 3 });
    expect(s.mapperCoverage).toEqual({ known: 1, total: 2, ratio: 0.5 });
    expect(s.perHour.reduce((a, h) => a + h.blocked + h.allowed, 0)).toBe(4);
  });

  it("finds peak rates and bursts", () => {
    const base = Math.floor(1_700_000_000_000 / 60_000) * 60_000;
    const recs: CaptureRecord[] = [];
    let n = 0;
    for (let m = 0; m < 10; m++) recs.push(rec({ id: String(n++), time: base + m * 60_000 }));
    for (let i = 0; i < 30; i++) {
      recs.push(rec({ id: String(n++), time: base + 10 * 60_000 + i * 100 }));
    }
    const s = summarize(recs, norm, () => false);
    expect(s.peakPerMinute).toEqual({ count: 30, startMs: base + 600_000 });
    expect(s.peakPerSecond?.count).toBe(10);
    expect(s.bursts.map((b) => b.startMs)).toEqual([base + 600_000]);
  });

  it("property: totals add up and ratios stay in range", () => {
    const arb = fc.record({
      id: fc.string(),
      time: fc.integer({ min: 0, max: 2_000_000_000_000 }),
      domain: fc.string(),
      client: fc.string(),
      status: fc.constantFrom("blocked" as const, "allowed" as const),
      piholeStatus: fc.option(fc.string(), { nil: null }),
    });
    fc.assert(
      fc.property(fc.array(arb, { maxLength: 40 }), (recs) => {
        const s = summarize(recs, norm, () => false);
        expect(s.blocked + s.allowed).toBe(s.total);
        expect(s.blockedRatio).toBeGreaterThanOrEqual(0);
        expect(s.blockedRatio).toBeLessThanOrEqual(1);
        expect(s.statusBreakdown.reduce((a, b) => a + b.count, 0)).toBe(s.total);
        expect(s.perHour.reduce((a, h) => a + h.blocked + h.allowed, 0)).toBe(s.total);
        expect(s.mapperCoverage.known).toBeLessThanOrEqual(s.mapperCoverage.total);
      }),
      { numRuns: 50 },
    );
  });
});

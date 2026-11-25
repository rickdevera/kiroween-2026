/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import {
  createInsights,
  detailLines,
  detailsForId,
  detailsForItem,
  recordInsight,
  summaryLines,
  topN,
  UNIDENTIFIED,
} from "../../../src/client/insights/insights.js";
import type { BoardEvent } from "../../../src/client/board/types.js";

const ev = (id: string, o: Partial<BoardEvent> = {}): BoardEvent => ({
  id,
  status: "blocked",
  origin: { lat: 0, lon: 0 },
  domain: "ads.example",
  client: "tv",
  company: "Adtrack Co",
  country: "US",
  ...o,
});
describe("placeholder domains (R7.5)", () => {
  it("leaves .invalid placeholders out of every list and the records", () => {
    const s = createInsights();
    recordInsight(s, ev("p1", { domain: "blocked-4.invalid", country: "Unknown" }));
    recordInsight(s, ev("p2", { domain: "blocked-9.invalid", client: "demo" }));
    expect(s.domains.size).toBe(0);
    expect(s.companies.size).toBe(0);
    expect(s.clients.size).toBe(0);
    expect(detailsForId(s, "p1")).toBeUndefined();
    recordInsight(s, ev("r1", { domain: "doubleclick.net" }));
    expect(topN(s.domains, 5)).toEqual([{ name: "doubleclick.net", count: 1 }]);
  });
  it("property: lists never hold a placeholder, real domains still count", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            fc.constantFrom("a.com", "b.net"),
            fc.nat(99).map((n) => `blocked-${n}.invalid`),
          ),
        ),
        (domains) => {
          const s = createInsights();
          domains.forEach((d, i) => recordInsight(s, ev(`e${i}`, { domain: d })));
          for (const name of s.domains.keys()) expect(name.endsWith(".invalid")).toBe(false);
          const real = domains.filter((d) => !d.endsWith(".invalid")).length;
          expect([...s.domains.values()].reduce((a, b) => a + b, 0)).toBe(real);
        },
      ),
    );
  });
});

describe("insights", () => {
  it("counts top domains, companies, and clients", () => {
    const s = createInsights();
    recordInsight(s, ev("1"));
    recordInsight(s, ev("2"));
    recordInsight(s, ev("3", { domain: "b.example", client: "laptop", company: "B Co" }));
    expect(topN(s.domains, 5)).toEqual([
      { name: "ads.example", count: 2 },
      { name: "b.example", count: 1 },
    ]);
    expect(topN(s.companies, 1)).toEqual([{ name: "Adtrack Co", count: 2 }]);
    expect(topN(s.clients, 5)[0]).toEqual({ name: "tv", count: 2 });
  });
  it("ignores allowed events and events without a domain", () => {
    const s = createInsights();
    recordInsight(s, ev("1", { status: "allowed" }));
    const noDomain = ev("2");
    delete noDomain.domain;
    recordInsight(s, noDomain);
    expect(s.records.size).toBe(0);
    expect(summaryLines(s)).toEqual(["No zombies yet. All quiet."]);
  });
  it("labels missing company and client as unidentified", () => {
    const s = createInsights();
    const e = ev("1");
    delete e.company;
    delete e.client;
    recordInsight(s, e);
    expect(detailsForId(s, "1")).toMatchObject({ company: UNIDENTIFIED, client: UNIDENTIFIED });
  });
  it("writes a plain-language summary naming the top client", () => {
    const s = createInsights();
    recordInsight(s, ev("1", { client: "living-room-tv" }));
    recordInsight(s, ev("2", { client: "living-room-tv" }));
    recordInsight(s, ev("3", { client: "laptop" }));
    const text = summaryLines(s).join(" ");
    expect(text).toContain("living-room-tv sent the most zombies");
    expect(text).toContain("ads.example was blocked the most");
    expect(text).toContain("Adtrack Co");
  });
  it("shows domain, company, origin, and client for a zombie and for a list item", () => {
    const s = createInsights();
    recordInsight(s, ev("1"));
    recordInsight(s, ev("2", { domain: "b.example", client: "laptop", country: "Unknown" }));
    expect(detailLines(detailsForId(s, "1")!)).toEqual([
      "Domain: ads.example",
      "Company: Adtrack Co",
      "Origin: US",
      "Client: tv",
    ]);
    const item = detailsForItem(s, "client", "laptop");
    expect(item?.domain).toBe("b.example");
    expect(detailLines(item!)).toContain("Origin: unidentified");
    expect(detailsForItem(s, "domain", "nope.example")).toBeUndefined();
  });
  it("keeps at most maxRecords records, dropping the oldest", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 20 }), fc.integer({ min: 0, max: 60 }), (max, n) => {
        const s = createInsights(max);
        for (let i = 0; i < n; i++) recordInsight(s, ev("id" + i));
        expect(s.records.size).toBe(Math.min(max, n));
        if (n > 0) expect(s.records.has("id" + (n - 1))).toBe(true);
      }),
    );
  });
  it("topN is sorted, bounded, and stable on ties", () => {
    fc.assert(
      fc.property(fc.dictionary(fc.string(), fc.integer({ min: 1, max: 9 })), (d) => {
        const m = new Map(Object.entries(d));
        const top = topN(m, 5);
        expect(top.length).toBeLessThanOrEqual(5);
        for (let i = 1; i < top.length; i++) {
          expect(top[i - 1]!.count).toBeGreaterThanOrEqual(top[i]!.count);
        }
        expect(topN(m, 5)).toEqual(top);
      }),
    );
  });
});

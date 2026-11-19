/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { isLocalOrIp, sanitizeCapture } from "../../../src/server/capture/sanitize.js";
import { normalizeDomain } from "../../../src/server/normalizer/normalize.js";
import type { CaptureRecord } from "../../../src/server/capture/capture.js";
const rec = (o: Partial<CaptureRecord>): CaptureRecord => ({
  id: "secret-id",
  time: 1_700_000_000_000,
  domain: "ads.tracker.com",
  client: "alice-laptop",
  status: "blocked",
  piholeStatus: "GRAVITY",
  ...o,
});
const known = (d: string) => d === "tracker.com" || d === "other.net";
const run = (rs: CaptureRecord[]) => sanitizeCapture(rs, normalizeDomain, known);
describe("isLocalOrIp", () => {
  it.each([
    "192.168.1.5",
    "printer",
    "nas.local",
    "x.home.arpa",
    "1.0.168.192.in-addr.arpa",
    "::1",
  ])("flags %s", (d) => expect(isLocalOrIp(d)).toBe(true));
  it("passes a public name", () => expect(isLocalOrIp("ads.tracker.com")).toBe(false));
});
describe("sanitizeCapture", () => {
  it("keeps only domain and offset, with the registrable domain", () => {
    const { dataset } = run([rec({ domain: "bob-phone-1234.Ads.Tracker.com." })]);
    expect(dataset.events).toEqual([{ offsetMs: 0, domain: "tracker.com" }]);
    const text = JSON.stringify(dataset);
    expect(text).not.toContain("alice");
    expect(text).not.toContain("secret-id");
    expect(text).not.toContain("bob");
    expect(text).not.toContain("GRAVITY");
  });
  it("drops allowed, off-list, local, and IP records and counts them", () => {
    const { dataset, stats } = run([
      rec({ status: "allowed" }),
      rec({ domain: "unknown.org" }),
      rec({ domain: "nas.local" }),
      rec({ domain: "10.0.0.2" }),
      rec({ domain: "x.other.net" }),
    ]);
    expect(dataset.events.map((e) => e.domain)).toEqual(["other.net"]);
    expect(stats).toMatchObject({
      input: 5,
      kept: 1,
      droppedAllowed: 1,
      droppedNotAllowListed: 1,
      droppedLocalOrIp: 2,
    });
  });
  it("sorts by time and keeps the original gaps", () => {
    const { dataset } = run([
      rec({ time: 1500 }),
      rec({ time: 1000, domain: "a.other.net" }),
      rec({ time: 1100 }),
    ]);
    expect(dataset.events.map((e) => e.offsetMs)).toEqual([0, 100, 500]);
  });
  it("handles an empty capture", () => {
    expect(run([]).dataset.events).toEqual([]);
  });
  it("property: no allowed events, sorted, gaps preserved, only allowed fields", () => {
    const recArb = fc.record({
      time: fc.integer({ min: 1_000, max: 1_000_000 }),
      status: fc.constantFrom<"blocked" | "allowed">("blocked", "allowed"),
      domain: fc.constantFrom("a.tracker.com", "b.other.net", "x.unknown.org", "pc.local"),
    });
    fc.assert(
      fc.property(fc.array(recArb), (items) => {
        const records = items.map((o, i) => rec({ ...o, id: `id${i}`, client: `client${i}` }));
        const { dataset, stats } = run(records);
        const expected = items
          .filter(
            (o) =>
              o.status === "blocked" && o.domain !== "x.unknown.org" && o.domain !== "pc.local",
          )
          .map((o) => o.time)
          .sort((a, b) => a - b);
        expect(dataset.events).toHaveLength(expected.length);
        expect(stats.kept).toBe(expected.length);
        expect(dataset.events.map((e) => e.offsetMs)).toEqual(
          expected.map((t) => t - (expected[0] ?? 0)),
        );
        for (const e of dataset.events) {
          expect(Object.keys(e).sort()).toEqual(["domain", "offsetMs"]);
          expect(known(e.domain)).toBe(true);
        }
      }),
    );
  });
});

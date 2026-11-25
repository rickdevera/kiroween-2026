/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Sanitized dataset rules (R2.6, R2.13): every event kept except local-name and IP lookups,
 * real status, real domain only for allow-listed blocked domains, stable `.invalid`
 * placeholders for everything else, no client or id in the output.
 */
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  PLACEHOLDERS_PER_KIND,
  isLocalOrIp,
  isPlaceholder,
  placeholderFor,
  sanitizeCapture,
} from "../../../src/server/capture/sanitize.js";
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
const PLACEHOLDER_RE = /^(allowed|blocked)-(\d+)\.invalid$/;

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

describe("placeholderFor", () => {
  it("is stable, numbered and inside the fixed set", () => {
    const a = placeholderFor("allowed", "example.com");
    expect(placeholderFor("allowed", "example.com")).toBe(a);
    const m = PLACEHOLDER_RE.exec(a);
    expect(m?.[1]).toBe("allowed");
    expect(Number(m?.[2])).toBeLessThan(PLACEHOLDERS_PER_KIND);
    expect(placeholderFor("blocked", "example.com")).toMatch(/^blocked-\d+\.invalid$/);
    expect(isPlaceholder(a)).toBe(true);
  });
});

describe("sanitizeCapture", () => {
  it("keeps offset, status and the registrable domain of an allow-listed blocked event", () => {
    const { dataset } = run([rec({ domain: "bob-phone-1234.Ads.Tracker.com." })]);
    expect(dataset.events).toEqual([{ offsetMs: 0, status: "blocked", domain: "tracker.com" }]);
    const text = JSON.stringify(dataset);
    expect(text).not.toContain("alice");
    expect(text).not.toContain("secret-id");
    expect(text).not.toContain("bob");
    expect(text).not.toContain("GRAVITY");
  });

  it("keeps allowed and unlisted blocked events as placeholders; drops local and IP", () => {
    const { dataset, stats } = run([
      rec({ time: 1, status: "allowed", domain: "www.bank.example.com" }),
      rec({ time: 2, domain: "unknown.org" }),
      rec({ time: 3, domain: "nas.local" }),
      rec({ time: 4, domain: "10.0.0.2" }),
      rec({ time: 5, domain: "x.other.net" }),
    ]);
    expect(dataset.events).toEqual([
      { offsetMs: 0, status: "allowed", domain: placeholderFor("allowed", "example.com") },
      { offsetMs: 1, status: "blocked", domain: placeholderFor("blocked", "unknown.org") },
      { offsetMs: 4, status: "blocked", domain: "other.net" },
    ]);
    expect(stats).toEqual({
      input: 5,
      kept: 3,
      keptBlocked: 2,
      keptAllowed: 1,
      keptBlockedReal: 1,
      keptBlockedPlaceholder: 1,
      droppedLocalOrIp: 2,
    });
  });

  it("an allow-listed domain that was allowed still becomes a placeholder", () => {
    const { dataset } = run([rec({ status: "allowed", domain: "tracker.com" })]);
    expect(dataset.events[0]?.domain).toMatch(/^allowed-\d+\.invalid$/);
  });

  it("sorts by time and keeps the original gaps", () => {
    const { dataset } = run([
      rec({ time: 1500 }),
      rec({ time: 1000, domain: "a.other.net" }),
      rec({ time: 1100, status: "allowed" }),
    ]);
    expect(dataset.events.map((e) => e.offsetMs)).toEqual([0, 100, 500]);
  });

  it("handles an empty capture", () => {
    expect(run([]).dataset.events).toEqual([]);
    expect("startTime" in run([]).dataset).toBe(false);
  });
  it("writes startTime, the epoch ms of the first kept event, and no other new field", () => {
    const { dataset } = run([
      rec({ time: 1_700_000_001_500 }),
      rec({ time: 1_700_000_000_900, domain: "nas.local" }),
      rec({ time: 1_700_000_001_000, status: "allowed" }),
    ]);
    expect(dataset.startTime).toBe(1_700_000_001_000);
    expect(Object.keys(dataset)).toEqual(["version", "startTime", "events"]);
    expect(dataset.events.map((e) => e.offsetMs)).toEqual([0, 500]);
  });

  it("property: kept = non-local events, sorted, gaps and status preserved, only safe domains", () => {
    const domains = [
      "a.tracker.com",
      "b.other.net",
      "x.unknown.org",
      "www.private-bank.com",
      "pc.local",
      "192.168.0.9",
    ];
    const recArb = fc.record({
      time: fc.integer({ min: 1_000, max: 1_000_000 }),
      status: fc.constantFrom<"blocked" | "allowed">("blocked", "allowed"),
      domain: fc.constantFrom(...domains),
    });
    fc.assert(
      fc.property(fc.array(recArb), (items) => {
        const records = items.map((o, i) => rec({ ...o, id: `id${i}`, client: `device-${i}` }));
        const { dataset, stats } = run(records);
        const expected = items
          .map((o, i) => ({ ...o, i }))
          .filter((o) => o.domain !== "pc.local" && o.domain !== "192.168.0.9")
          .sort((a, b) => a.time - b.time || a.i - b.i);
        expect(dataset.events).toHaveLength(expected.length);
        expect(stats.kept).toBe(expected.length);
        expect(dataset.events.map((e) => e.status)).toEqual(expected.map((o) => o.status));
        expect(dataset.events.map((e) => e.offsetMs)).toEqual(
          expected.map((o) => o.time - (expected[0]?.time ?? 0)),
        );
        const text = JSON.stringify(dataset);
        expect(text).not.toContain("device-");
        expect(text).not.toContain("unknown.org");
        expect(text).not.toContain("private-bank");
        for (const e of dataset.events) {
          expect(Object.keys(e)).toEqual(["offsetMs", "status", "domain"]);
          if (e.status === "allowed") expect(e.domain).toMatch(/^allowed-\d+\.invalid$/);
          else if (!known(e.domain)) expect(e.domain).toMatch(/^blocked-\d+\.invalid$/);
        }
      }),
    );
  });

  it("property: the same real domain always gets the same placeholder", () => {
    fc.assert(
      fc.property(
        fc.domain(),
        fc.constantFrom<"blocked" | "allowed">("blocked", "allowed"),
        (d, s) => {
          const a = run([rec({ domain: d, status: s, time: 1 })]).dataset.events[0];
          const b = run([rec({ domain: d, status: s, time: 9 })]).dataset.events[0];
          expect(a?.domain).toBe(b?.domain);
        },
      ),
    );
  });
});

/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
/**
 * Tests for scripts/build-demo-dataset.ts (R2.6, R2.13). A synthetic capture in a temp dir,
 * the committed origins.json.example as the allow-list. No network.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import fc from "fast-check";
import { buildDemoDataset, summaryLines } from "../../scripts/build-demo-dataset.js";
import type { DemoDataset } from "../../src/server/capture/sanitize.js";
import { FALLBACK_POINTS, loadDataset, makeMapper } from "../../src/server/mapper/mapper.js";
import { normalizeDomain } from "../../src/server/normalizer/normalize.js";

const ORIGINS = resolve("data/origins.json.example");
const allowList = loadDataset(ORIGINS);
const LISTED = ["doubleclick.net", "googlesyndication.com", "facebook.com"];
const UNLISTED_BLOCKED = ["evil-tracker-unlisted.com", "secret-ads.example.org"];
const ALLOWED = ["mybank-private.com", "www.family-photos.net", "doubleclick.net"];
const LOCAL = ["nas.local", "192.168.1.7", "printer"];
const CLIENTS = ["alice-iphone", "bobs-macbook.lan", "192.168.1.44"];

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

interface Rec {
  time: number;
  status: "blocked" | "allowed";
  domain: string;
  client: string;
}

function build(recs: Rec[]): { dataset: DemoDataset; text: string; lines: string[] } {
  const dir = mkdtempSync(join(tmpdir(), "demo-ds-"));
  dirs.push(dir);
  const capturePath = join(dir, "capture.jsonl");
  const outPath = join(dir, "out.json");
  writeFileSync(
    capturePath,
    recs.map((r, i) => JSON.stringify({ id: `q${i}`, ...r, piholeStatus: "X" })).join("\n") + "\n",
  );
  const result = buildDemoDataset({ capturePath, outPath, originsPath: ORIGINS });
  const text = readFileSync(outPath, "utf-8");
  expect(result.bytes).toBe(Buffer.byteLength(text));
  return { dataset: JSON.parse(text) as DemoDataset, text, lines: summaryLines(outPath, result) };
}

const recArb = fc.record({
  time: fc.integer({ min: 1_700_000_000_000, max: 1_700_000_900_000 }),
  status: fc.constantFrom<"blocked" | "allowed">("blocked", "allowed"),
  domain: fc.constantFrom(...LISTED, ...UNLISTED_BLOCKED, ...ALLOWED, ...LOCAL),
  client: fc.constantFrom(...CLIENTS),
});

describe("build-demo-dataset", () => {
  it("property: no real allowed domain, no unlisted blocked domain, no client name", () => {
    fc.assert(
      fc.property(fc.array(recArb, { maxLength: 60 }), (recs) => {
        const { dataset, text } = build(recs);
        for (const c of CLIENTS) expect(text).not.toContain(c);
        for (const d of [...UNLISTED_BLOCKED, "mybank-private", "family-photos"]) {
          expect(text).not.toContain(d);
        }
        for (const e of dataset.events) {
          if (e.status === "allowed") expect(e.domain).toMatch(/^allowed-\d+\.invalid$/);
          else if (!e.domain.endsWith(".invalid"))
            expect(Object.hasOwn(allowList, e.domain)).toBe(true);
          else expect(e.domain).toMatch(/^blocked-\d+\.invalid$/);
        }
      }),
      { numRuns: 25 },
    );
  });

  it("property: the dataset block rate matches the capture's (local and IP lookups aside)", () => {
    fc.assert(
      fc.property(fc.array(recArb, { minLength: 1, maxLength: 60 }), (recs) => {
        const { dataset } = build(recs);
        const kept = recs.filter((r) => !LOCAL.includes(r.domain));
        expect(dataset.events).toHaveLength(kept.length);
        const blocked = (xs: Array<{ status: string }>) =>
          xs.filter((x) => x.status === "blocked").length;
        expect(blocked(dataset.events)).toBe(blocked(kept));
      }),
      { numRuns: 25 },
    );
  });

  it("placeholders reach fallback points through the normalizer and mapper", () => {
    const { dataset } = build(
      [...UNLISTED_BLOCKED, ...ALLOWED].flatMap((domain, i) => [
        { time: 1_700_000_000_000 + i, status: "blocked" as const, domain, client: "c" },
        { time: 1_700_000_000_500 + i, status: "allowed" as const, domain, client: "c" },
      ]),
    );
    const map = makeMapper(allowList);
    const placeholders = dataset.events.filter((e) => e.domain.endsWith(".invalid"));
    expect(placeholders.length).toBeGreaterThan(0);
    for (const e of placeholders) {
      const n = normalizeDomain(e.domain);
      expect(n).toBe(e.domain);
      const o = map(n);
      expect(o.confidence).toBe("unknown");
      expect(FALLBACK_POINTS.some((p) => p.lat === o.lat && p.lon === o.lon)).toBe(true);
    }
  });

  it("every placeholder in the fixed set normalizes to itself and maps to a fallback point", () => {
    const map = makeMapper(allowList);
    const seen = new Set<string>();
    for (const kind of ["allowed", "blocked"]) {
      for (let n = 0; n < 100; n++) {
        const d = `${kind}-${n}.invalid`;
        expect(normalizeDomain(d)).toBe(d);
        const o = map(d);
        expect(o.confidence).toBe("unknown");
        seen.add(`${o.lat},${o.lon}`);
      }
    }
    // The placeholders spread over the fallback points instead of landing on one.
    expect(seen.size).toBeGreaterThan(1);
  });

  it("prints counts only, never a domain or client", () => {
    const { lines } = build([
      { time: 1, status: "blocked", domain: "doubleclick.net", client: "alice-iphone" },
      { time: 2, status: "allowed", domain: "mybank-private.com", client: "alice-iphone" },
    ]);
    const all = lines.join("\n");
    expect(all).not.toContain("doubleclick");
    expect(all).not.toContain("mybank");
    expect(all).not.toContain("alice");
    expect(all).toContain("block rate 50.00%");
    expect(all).toContain(`startTime 1 (${new Date(1).toISOString()})`);
  });
  it("writes startTime as the first kept event's time", () => {
    const { dataset, text } = build([
      { time: 1_700_000_000_400, status: "blocked", domain: "doubleclick.net", client: "c" },
      { time: 1_700_000_000_100, status: "allowed", domain: "printer", client: "c" },
      { time: 1_700_000_000_200, status: "allowed", domain: "mybank-private.com", client: "c" },
    ]);
    expect(dataset.startTime).toBe(1_700_000_000_200);
    expect(JSON.parse(text)).toHaveProperty("startTime", 1_700_000_000_200);
  });
});

/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */

/**
 * Tests for the origin mapper (R3.1–R3.5, design Component 3).
 *
 * Property-based tests (fast-check) cover the four mapper invariants:
 *  1. Deterministic: mapDomain(x) deep-equals mapDomain(x) for any string.
 *  2. Valid coordinates: lat ∈ [-90, 90], lon ∈ [-180, 180] for any string.
 *  3. Never throws: no string input causes an exception.
 *  4. Unknown fallback: a domain absent from the dataset returns confidence 'unknown'
 *     and lands on one of the 8 R3.2 land fallback points; every point is used.
 *  5. Known lookup: a domain in the example file returns confidence 'known' with
 *     the correct company.
 *
 * Tests use data/origins.json.example so they run without the full dataset build.
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { resolve } from "node:path";
import {
  DEFAULT_DATASET_PATH,
  FALLBACK_POINTS,
  loadDataset,
  makeMapper,
  resolveDatasetPath,
  unknownOrigin,
} from "../../../src/server/mapper/mapper.js";
import { fnv1a32 } from "../../../src/server/mapper/hash.js";

// ---------------------------------------------------------------------------
// Test fixture — example dataset (3–5 entries, no network required)
// ---------------------------------------------------------------------------

const EXAMPLE_PATH = resolve(
  new URL(".", import.meta.url).pathname,
  "../../..", // workspace root from tests/server/mapper/
  "data/origins.json.example",
);

const exampleDataset = loadDataset(EXAMPLE_PATH);
const mapDomain = makeMapper(exampleDataset);

const REPO_ROOT = resolve(new URL(".", import.meta.url).pathname, "../../..");

/** True when (lat, lon) is exactly one of the R3.2 fallback points. */
function isFallbackPoint(lat: number, lon: number): boolean {
  return FALLBACK_POINTS.some((p) => p.lat === lat && p.lon === lon);
}

// ---------------------------------------------------------------------------
// Dataset path and fallback list
// ---------------------------------------------------------------------------
describe("dataset path", () => {
  it("default path is the repo's data/origins.json", () => {
    expect(DEFAULT_DATASET_PATH).toBe(resolve(REPO_ROOT, "data", "origins.json"));
  });

  it("uses the default path when ORIGINS_FILE is not set", () => {
    expect(resolveDatasetPath({})).toBe(DEFAULT_DATASET_PATH);
    expect(resolveDatasetPath({ ORIGINS_FILE: "" })).toBe(DEFAULT_DATASET_PATH);
  });

  it("uses ORIGINS_FILE when set", () => {
    expect(resolveDatasetPath({ ORIGINS_FILE: EXAMPLE_PATH })).toBe(EXAMPLE_PATH);
  });
});

describe("fallback points (R3.2)", () => {
  it("are the 8 listed points, in order", () => {
    expect(FALLBACK_POINTS).toStrictEqual([
      { lat: 56.0, lon: -106.0 },
      { lat: -10.0, lon: -55.0 },
      { lat: 51.0, lon: 10.0 },
      { lat: 8.0, lon: 20.0 },
      { lat: 60.0, lon: 90.0 },
      { lat: 35.0, lon: 103.0 },
      { lat: 22.0, lon: 79.0 },
      { lat: -25.0, lon: 134.0 },
    ]);
  });

  it("no fallback point is within 5 degrees of the house (39.8, -98.6)", () => {
    for (const p of FALLBACK_POINTS) {
      const distance = Math.hypot(p.lat - 39.8, p.lon - -98.6);
      expect(distance).toBeGreaterThan(5);
    }
  });

  it("picks the point by FNV-1a 32-bit hash modulo 8", () => {
    for (const domain of ["example.com", "segment.io", "", "a"]) {
      const expected = FALLBACK_POINTS[fnv1a32(domain) % 8]!;
      const result = unknownOrigin(domain);
      expect(result.lat).toBe(expected.lat);
      expect(result.lon).toBe(expected.lon);
    }
  });
});

describe("fnv1a32", () => {
  it("matches the published FNV-1a 32-bit test vectors", () => {
    expect(fnv1a32("")).toBe(0x811c9dc5);
    expect(fnv1a32("a")).toBe(0xe40c292c);
    expect(fnv1a32("foobar")).toBe(0xbf9cf968);
  });
});

// ---------------------------------------------------------------------------
// Unit examples
// ---------------------------------------------------------------------------

describe("mapDomain — unit examples", () => {
  it("returns confidence 'known' for a domain in the example file", () => {
    const result = mapDomain("doubleclick.net");
    expect(result.confidence).toBe("known");
    expect(result.company).toBe("Google LLC");
    expect(result.country).toBe("US");
  });

  it("returns confidence 'unknown' for a domain not in the dataset", () => {
    const result = mapDomain("not-in-dataset.example");
    expect(result.confidence).toBe("unknown");
    expect(result.country).toBe("Unknown");
    expect(result.company).toBeUndefined();
  });

  it("returns one of the R3.2 land fallback points for unknown domains", () => {
    const result = mapDomain("not-in-dataset.example");
    expect(isFallbackPoint(result.lat, result.lon)).toBe(true);
  });

  it("places a non-string input on a fixed fallback point", () => {
    const result = mapDomain(undefined as unknown as string);
    expect(result).toStrictEqual({
      country: "Unknown",
      lat: FALLBACK_POINTS[0]!.lat,
      lon: FALLBACK_POINTS[0]!.lon,
      confidence: "unknown",
    });
  });

  it("returns valid coordinates for a known domain", () => {
    const result = mapDomain("facebook.com");
    expect(result.lat).toBeGreaterThanOrEqual(-90);
    expect(result.lat).toBeLessThanOrEqual(90);
    expect(result.lon).toBeGreaterThanOrEqual(-180);
    expect(result.lon).toBeLessThanOrEqual(180);
  });

  it("handles empty string without throwing", () => {
    expect(() => mapDomain("")).not.toThrow();
    const result = mapDomain("");
    expect(result.confidence).toBe("unknown");
  });

  it("all five example entries return 'known'", () => {
    const knownDomains = [
      "doubleclick.net",
      "googlesyndication.com",
      "facebook.com",
      "ads-twitter.com",
      "adnxs.com",
    ];
    for (const domain of knownDomains) {
      expect(mapDomain(domain).confidence).toBe("known");
    }
  });
});

// ---------------------------------------------------------------------------
// Arbitrary for property tests
// ---------------------------------------------------------------------------

const anyString = fc.oneof(
  // Realistic domain strings
  fc.constantFrom(
    "doubleclick.net",
    "googlesyndication.com",
    "facebook.com",
    "not-in-dataset.example",
    "192.168.1.1",
    "localhost",
    "",
    "xn--nxasmq6b.com",
  ),
  // Completely arbitrary unicode strings
  fc.string(),
  // Long strings
  fc.string({ minLength: 500, maxLength: 2000 }),
  // SQL injection attempts
  fc.constantFrom(
    "'; DROP TABLE origins; --",
    "1' OR '1'='1",
    "<script>alert(1)</script>",
  ),
  // Random domain-ish strings
  fc
    .array(fc.stringMatching(/^[a-z]{1,15}$/), { minLength: 1, maxLength: 4 })
    .map((parts) => parts.join(".")),
);

// ---------------------------------------------------------------------------
// Property 1: Deterministic
// ---------------------------------------------------------------------------

describe("mapDomain — property: deterministic", () => {
  it("mapDomain(x) deep-equals mapDomain(x) for any string", () => {
    fc.assert(
      fc.property(anyString, (input) => {
        const first = mapDomain(input);
        const second = mapDomain(input);
        expect(first).toStrictEqual(second);
      }),
      { numRuns: 300 },
    );
  });
});

// ---------------------------------------------------------------------------
// Property 2: Valid coordinates
// ---------------------------------------------------------------------------

describe("mapDomain — property: valid coordinates", () => {
  it("lat ∈ [-90, 90] and lon ∈ [-180, 180] for any string input", () => {
    fc.assert(
      fc.property(anyString, (input) => {
        const result = mapDomain(input);
        expect(result.lat).toBeGreaterThanOrEqual(-90);
        expect(result.lat).toBeLessThanOrEqual(90);
        expect(result.lon).toBeGreaterThanOrEqual(-180);
        expect(result.lon).toBeLessThanOrEqual(180);
      }),
      { numRuns: 300 },
    );
  });
});

// ---------------------------------------------------------------------------
// Property 3: Never throws
// ---------------------------------------------------------------------------

describe("mapDomain — property: never throws", () => {
  it("does not throw for any string, including empty, long, Unicode, SQL injection", () => {
    fc.assert(
      fc.property(anyString, (input) => {
        expect(() => mapDomain(input)).not.toThrow();
      }),
      { numRuns: 300 },
    );
  });
});

// ---------------------------------------------------------------------------
// Property 4: Unknown fallback
// ---------------------------------------------------------------------------

describe("mapDomain — property: unknown fallback", () => {
  it("a domain not in the dataset returns confidence 'unknown'", () => {
    // Build a mapper backed by a single-entry dataset to have a clear 'not present' set
    const singleEntry = makeMapper({
      "known-domain.com": { company: "ACME", country: "US", lat: 40, lon: -74 },
    });

    fc.assert(
      fc.property(
        fc.string().filter((s) => s !== "known-domain.com"),
        (input) => {
          const result = singleEntry(input);
          expect(result.confidence).toBe("unknown");
          expect(result.country).toBe("Unknown");
          expect(result.company).toBeUndefined();
          expect(isFallbackPoint(result.lat, result.lon)).toBe(true);
        },
      ),
      { numRuns: 300 },
    );
  });

  it("every fallback point is used across a few thousand generated domains", () => {
    const domains = fc.sample(
      fc
        .array(fc.stringMatching(/^[a-z0-9-]{1,20}$/), { minLength: 2, maxLength: 4 })
        .map((parts) => parts.join(".")),
      { numRuns: 3000, seed: 42 },
    );
    const used = new Set<string>();
    for (const domain of domains) {
      const result = mapDomain(domain);
      if (result.confidence === "unknown") used.add(`${result.lat},${result.lon}`);
    }
    expect(used.size).toBe(FALLBACK_POINTS.length);
  });
});

// ---------------------------------------------------------------------------
// Property 5: Known lookup
// ---------------------------------------------------------------------------

describe("mapDomain — property: known lookup", () => {
  it("every domain in the example file returns confidence 'known' with correct company", () => {
    const entries = Object.entries(exampleDataset);
    expect(entries.length).toBeGreaterThanOrEqual(3);

    for (const [domain, entry] of entries) {
      const result = mapDomain(domain);
      expect(result.confidence).toBe("known");
      expect(result.company).toBe(entry.company);
      expect(result.country).toBe(entry.country);
    }
  });
});

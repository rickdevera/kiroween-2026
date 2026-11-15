/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */

/**
 * Tests for the query normalizer (R3.4).
 *
 * Covers unit examples and property-based tests for:
 *  - Idempotency: normalize(normalize(x)) === normalize(x)
 *  - Case-insensitivity: normalize(x.toUpperCase()) === normalize(x)
 *  - Trailing dot ignored: normalize("foo.com.") === normalize("foo.com")
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { normalizeDomain } from "../../../src/server/normalizer/normalize.js";

// ---------------------------------------------------------------------------
// Unit examples
// ---------------------------------------------------------------------------

describe("normalizeDomain — unit examples", () => {
  it("lowercases a domain", () => {
    expect(normalizeDomain("EXAMPLE.COM")).toBe("example.com");
  });

  it("strips a trailing dot", () => {
    expect(normalizeDomain("example.com.")).toBe("example.com");
  });

  it("strips multiple trailing dots", () => {
    expect(normalizeDomain("example.com...")).toBe("example.com");
  });

  it("resolves a subdomain to its registrable domain", () => {
    expect(normalizeDomain("ads.doubleclick.net")).toBe("doubleclick.net");
  });

  it("resolves a deep subdomain to its registrable domain", () => {
    expect(normalizeDomain("pagead2.googlesyndication.com")).toBe("googlesyndication.com");
  });

  it("handles an already-normalised domain without change", () => {
    expect(normalizeDomain("example.com")).toBe("example.com");
  });

  it("handles an IP address by returning it lowercase (no dot stripping for IPs)", () => {
    const result = normalizeDomain("192.168.1.1");
    expect(result).toBe("192.168.1.1");
  });

  it("returns empty string for an empty input", () => {
    expect(normalizeDomain("")).toBe("");
  });

  it("handles a .local hostname gracefully", () => {
    const result = normalizeDomain("macbook.local");
    // No registrable domain for .local — returns cleaned string
    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// Property-based tests
// ---------------------------------------------------------------------------

/** Arbitrary realistic-ish domain strings */
const domainArb = fc.oneof(
  // Known real domains
  fc.constantFrom(
    "example.com",
    "EXAMPLE.COM",
    "Example.Com",
    "ads.example.com.",
    "sub.ads.EXAMPLE.COM.",
    "doubleclick.net",
    "www.GOOGLE.COM",
    "pagead2.googlesyndication.com",
    "192.168.1.1",
    "localhost",
    "device.local",
    "pi.hole",
  ),
  // Random letter+dot strings (many won't have a registrable domain — that's fine)
  fc
    .array(fc.stringMatching(/^[a-z]{1,15}$/), { minLength: 1, maxLength: 4 })
    .map((parts) => parts.join(".")),
);

describe("normalizeDomain — property: idempotent", () => {
  it("normalize(normalize(x)) === normalize(x) for any domain string", () => {
    fc.assert(
      fc.property(domainArb, (domain) => {
        const once = normalizeDomain(domain);
        const twice = normalizeDomain(once);
        expect(twice).toBe(once);
      }),
      { numRuns: 200 },
    );
  });
});

describe("normalizeDomain — property: case-insensitive", () => {
  it("normalize(x.toUpperCase()) === normalize(x)", () => {
    fc.assert(
      fc.property(domainArb, (domain) => {
        expect(normalizeDomain(domain.toUpperCase())).toBe(normalizeDomain(domain));
      }),
      { numRuns: 200 },
    );
  });
});

describe("normalizeDomain — property: trailing dot ignored", () => {
  it("normalize(x + '.') === normalize(x)", () => {
    fc.assert(
      fc.property(domainArb, (domain) => {
        expect(normalizeDomain(domain + ".")).toBe(normalizeDomain(domain));
      }),
      { numRuns: 200 },
    );
  });
});

describe("normalizeDomain — property: result never contains trailing dot", () => {
  it("output never ends with a dot", () => {
    fc.assert(
      fc.property(domainArb, (domain) => {
        const result = normalizeDomain(domain);
        expect(result.endsWith(".")).toBe(false);
      }),
      { numRuns: 200 },
    );
  });
});

describe("normalizeDomain — property: result is always lowercase", () => {
  it("output === output.toLowerCase()", () => {
    fc.assert(
      fc.property(domainArb, (domain) => {
        const result = normalizeDomain(domain);
        expect(result).toBe(result.toLowerCase());
      }),
      { numRuns: 200 },
    );
  });
});

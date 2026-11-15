/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */

/**
 * Query normalizer (R3.4).
 *
 * Lowercases a domain name, strips trailing dots, and resolves it to its
 * registrable domain (eTLD+1). Never makes network calls — purely in-process
 * string transforms and a local public-suffix list lookup via tldts.
 *
 * Invariants (verified by property-based tests):
 *  - Idempotent: normalize(normalize(x)) === normalize(x)
 *  - Case-insensitive: normalize(x.toUpperCase()) === normalize(x)
 *  - Trailing dot ignored: normalize("foo.com.") === normalize("foo.com")
 */

import { parse } from "tldts";

/**
 * Normalise a raw domain string.
 *
 * Returns the registrable domain (eTLD+1) when the input is a valid domain,
 * or the lowercased + dot-stripped input as a fallback for IP addresses,
 * local hostnames, and other strings the public-suffix parser cannot classify.
 */
export function normalizeDomain(raw: string): string {
  if (typeof raw !== "string") return "";

  // 1. Lowercase and strip trailing dots
  const cleaned = raw.toLowerCase().replace(/\.+$/, "");

  // 2. Attempt to resolve to registrable domain
  const result = parse(cleaned, { allowPrivateDomains: true });
  if (result.domain) {
    return result.domain;
  }

  // Fallback: return the cleaned string (handles IPs, .local, bare hostnames)
  return cleaned;
}

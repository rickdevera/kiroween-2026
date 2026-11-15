/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */

/**
 * A single classified DNS query event from Pi-hole or the demo source.
 * This is the canonical event shape shared between all data sources and the browser.
 */
export interface QueryEvent {
  /** Stable identifier — Pi-hole query id (string-ified) or demo-generated UUID */
  id: string;
  /** Unix timestamp in milliseconds */
  time: number;
  /** Raw domain as returned by Pi-hole (before normalisation) */
  domain: string;
  /** Client IP or hostname that made the query */
  client: string;
  /** Whether Pi-hole blocked or allowed this query */
  status: "blocked" | "allowed";
}

/**
 * Discriminated result type used by the Pi-hole client for each operation.
 * Avoids throwing across async boundaries for expected failure modes.
 */
export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: PiholeError };

/** Structured errors returned by the Pi-hole client. */
export type PiholeError =
  | { kind: "auth_failed"; message: string }
  | { kind: "unreachable"; message: string; cause?: unknown }
  | { kind: "api_error"; message: string; status?: number }
  | { kind: "unknown"; message: string; cause?: unknown };

/**
 * The resolved geographic origin for a domain.
 *
 * Returned by the origin mapper (Component 3). Coordinates are always valid
 * lat/lon values. When the domain is not in the dataset, confidence is
 * 'unknown' and the fallback coordinates (Atlantic Ocean) are returned so the
 * zombie still appears on the map.
 */
export interface Origin {
  /** ISO 3166-1 alpha-2 country code, or 'Unknown' for the fallback. */
  country: string;
  /** Latitude in [-90, 90]. */
  lat: number;
  /** Longitude in [-180, 180]. */
  lon: number;
  /** Owning company name, if known. */
  company?: string;
  /** Whether the lookup matched a dataset entry ('known') or used the fallback ('unknown'). */
  confidence: "known" | "unknown";
}

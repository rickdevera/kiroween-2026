/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */

/**
 * Pi-hole v6 client.
 *
 * Authenticates against the Pi-hole v6 API, polls recent queries since a
 * given cursor timestamp, and classifies each query as blocked or allowed.
 *
 * Privacy contract (R1.5): queried domain names are NEVER sent to any external
 * service. All lookups are local. This module only contacts the Pi-hole host
 * named in the constructor options.
 */

import PiHoleClient from "pihole-js";
import type { QueryLogEntry } from "pihole-js";
import type { QueryEvent, Result, PiholeError } from "../types.js";

export interface PiholeClientOptions {
  /** Base URL of the Pi-hole v6 instance, e.g. "http://pi.hole" */
  baseUrl: string;
  /** Pi-hole app password */
  password: string;
  /** Maximum number of queries to fetch per poll (default 200) */
  pageSize?: number;
}

/** Backoff settings for transient retry logic (R1.3, R1.4). */
const BACKOFF_BASE_MS = 1_000;
const BACKOFF_MAX_MS = 60_000;
const BACKOFF_FACTOR = 2;

/** Pi-hole query status strings that indicate a blocked query. */
const BLOCKED_STATUSES = new Set([
  "GRAVITY",
  "REGEX_BLACKLIST",
  "BLACKLIST",
  "EXTERNAL_BLOCKED_IP",
  "EXTERNAL_BLOCKED_NULL",
  "EXTERNAL_BLOCKED_NXRA",
  "GRAVITY_CNAME",
  "REGEX_BLACKLIST_CNAME",
  "BLACKLIST_CNAME",
  "RETRIED_DNSSEC",
  "IN_PROGRESS",
  "DBBUSY",
  "SPEC_DOMAIN",
  "CACHE_STALE",
  // Numeric aliases used by some Pi-hole v6 builds
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "11",
  "14",
  "15",
]);

function classifyStatus(raw: string | null): "blocked" | "allowed" {
  if (raw === null) return "allowed";
  return BLOCKED_STATUSES.has(raw.toUpperCase()) ? "blocked" : "allowed";
}

function toQueryEvent(entry: QueryLogEntry): QueryEvent {
  return {
    id: String(entry.id),
    time: Math.round(entry.time * 1000), // Pi-hole returns Unix seconds (float)
    domain: entry.domain,
    client: entry.client.name ?? entry.client.ip,
    status: classifyStatus(entry.status),
  };
}

function toPiholeError(err: unknown, context: string): PiholeError {
  const msg = err instanceof Error ? err.message : String(err);
  if (
    msg.includes("401") ||
    msg.includes("Unauthorized") ||
    msg.includes("auth") ||
    msg.toLowerCase().includes("password")
  ) {
    return { kind: "auth_failed", message: `${context}: ${msg}` };
  }
  if (
    msg.includes("ECONNREFUSED") ||
    msg.includes("ENOTFOUND") ||
    msg.includes("ETIMEDOUT") ||
    msg.includes("fetch failed") ||
    msg.includes("network")
  ) {
    return { kind: "unreachable", message: `${context}: ${msg}`, cause: err };
  }
  return { kind: "unknown", message: `${context}: ${msg}`, cause: err };
}

export class PiholeQueryClient {
  private readonly sdk: PiHoleClient;
  private readonly pageSize: number;

  constructor(options: PiholeClientOptions) {
    this.sdk = new PiHoleClient({
      baseUrl: options.baseUrl,
      password: options.password,
      userAgent: "norad-zombie-defense/0.1",
    });
    this.pageSize = options.pageSize ?? 200;
  }

  /**
   * Verify credentials are accepted by the Pi-hole instance.
   * Returns ok:true on success, ok:false with an auth_failed error on bad credentials,
   * or ok:false with an unreachable error when the host is not reachable.
   */
  async checkAuth(): Promise<Result<void>> {
    try {
      await this.sdk.auth.check();
      return { ok: true, value: undefined };
    } catch (err) {
      const piErr = toPiholeError(err, "auth check");
      return { ok: false, error: piErr };
    }
  }

  /**
   * Poll recent queries from Pi-hole that were recorded after `sinceTimestampMs`.
   *
   * Returns a Result containing an array of QueryEvent objects sorted oldest-first,
   * or a PiholeError when the request could not be completed.
   *
   * Never sends domain names to any external service (R1.5).
   */
  async pollSince(sinceTimestampMs: number): Promise<Result<QueryEvent[]>> {
    try {
      // Pi-hole v6 queries.list accepts a `cursor` timestamp (seconds, float).
      const sinceSeconds = sinceTimestampMs / 1000;
      const response = await this.sdk.queries.list({
        from: sinceSeconds,
        length: this.pageSize,
      } as Parameters<typeof this.sdk.queries.list>[0]);

      const events: QueryEvent[] = response.queries.map(toQueryEvent);
      // Sort oldest-first so callers can advance the cursor with the last event's time.
      events.sort((a, b) => a.time - b.time);
      return { ok: true, value: events };
    } catch (err) {
      const piErr = toPiholeError(err, "poll queries");
      return { ok: false, error: piErr };
    }
  }
}

/**
 * Compute the next exponential backoff delay given the current attempt number (0-indexed).
 * Exported for testing.
 */
export function backoffDelay(attempt: number): number {
  const delay = BACKOFF_BASE_MS * Math.pow(BACKOFF_FACTOR, attempt);
  return Math.min(delay, BACKOFF_MAX_MS);
}

/**
 * Determine whether a PiholeError is worth retrying.
 * auth_failed errors are permanent; unreachable and unknown errors are transient.
 */
export function isRetryable(error: PiholeError): boolean {
  return error.kind !== "auth_failed";
}

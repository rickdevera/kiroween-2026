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
  /** Optional fetch implementation (tests). Defaults to global fetch. */
  fetch?: typeof fetch;
}

/** Backoff settings for transient retry logic (R1.3, R1.4). */
const BACKOFF_BASE_MS = 1_000;
const BACKOFF_MAX_MS = 60_000;
const BACKOFF_FACTOR = 2;

/**
 * Pi-hole v6 query statuses that mean the query was blocked.
 * Source: Pi-hole FTL v6, src/datastructure.c (the status names the API returns).
 * Cache, forwarded, stale-cache, retried, in-progress, DB-busy and special-domain
 * statuses are treated as allowed. FTL's own is_blocked() also counts DBBUSY and
 * SPECIAL_DOMAIN as blocked. The v6 API returns names, so there are no numeric aliases.
 */
export const BLOCKED_STATUSES: ReadonlySet<string> = new Set([
  "GRAVITY",
  "REGEX",
  "DENYLIST",
  "EXTERNAL_BLOCKED_IP",
  "EXTERNAL_BLOCKED_NULL",
  "EXTERNAL_BLOCKED_NXRA",
  "EXTERNAL_BLOCKED_EDE15",
  "GRAVITY_CNAME",
  "REGEX_CNAME",
  "DENYLIST_CNAME",
]);

export function classifyStatus(raw: string | null): "blocked" | "allowed" {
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

/** A QueryEvent paired with the raw Pi-hole status string (used by capture mode). */
export interface RawQueryEvent {
  event: QueryEvent;
  /** Raw Pi-hole status string, or null when Pi-hole returned none. */
  piholeStatus: string | null;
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
  /** True once this process holds a Pi-hole session that logout() should end. */
  private sessionOpen = false;

  constructor(options: PiholeClientOptions) {
    this.sdk = new PiHoleClient({
      baseUrl: options.baseUrl,
      password: options.password,
      userAgent: "zwacs/0.1",
      ...(options.fetch ? { fetch: options.fetch } : {}),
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
      // Pi-hole v6 caps concurrent sessions. Make one session-authenticated request so
      // the session opened here is the cached one that polling reuses (one process, one
      // session). auth.check() is unauthenticated and 401s on a protected Pi-hole.
      // auth.login({ password }) bypasses the session cache and would open a second seat.
      // A wrong password makes the SDK throw "Password incorrect" (401) -> auth_failed.
      await this.sdk.queries.list({ length: 1 } as Parameters<typeof this.sdk.queries.list>[0]);
      this.sessionOpen = true;
      return { ok: true, value: undefined };
    } catch (err) {
      const piErr = toPiholeError(err, "auth check");
      return { ok: false, error: piErr };
    }
  }
  /**
   * Ends the Pi-hole session this process opened. No-op when none was opened.
   * Never throws; a failed logout is not actionable at shutdown.
   */
  async logout(): Promise<void> {
    if (!this.sessionOpen) return;
    this.sessionOpen = false;
    try {
      await this.sdk.auth.logout();
    } catch {
      // Session may already be gone (expired or cleared in the admin page).
    }
  }
  /**
   * Fetches one page of query history in [fromMs, untilMs], starting at offset `start`.
   * Used by backfill. Returns the raw events and the filtered record total.
   */
  async pageRaw(
    fromMs: number,
    untilMs: number,
    start: number,
    length: number,
  ): Promise<Result<{ items: RawQueryEvent[]; recordsFiltered: number | undefined }>> {
    try {
      const response = await this.sdk.queries.list({
        from: fromMs / 1000,
        until: untilMs / 1000,
        start,
        length,
        disk: true,
      } as Parameters<typeof this.sdk.queries.list>[0]);
      const items: RawQueryEvent[] = response.queries.map((entry) => ({
        event: toQueryEvent(entry),
        piholeStatus: entry.status ?? null,
      }));
      const rf = response.recordsFiltered;
      return {
        ok: true,
        value: { items, recordsFiltered: typeof rf === "number" ? rf : undefined },
      };
    } catch (err) {
      return { ok: false, error: toPiholeError(err, "backfill page") };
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
    const raw = await this.pollRawSince(sinceTimestampMs);
    if (!raw.ok) return raw;
    return { ok: true, value: raw.value.map((r) => r.event) };
  }

  /**
   * Same poll as `pollSince`, but each event keeps the raw Pi-hole status string.
   * Used by capture mode. Sorted oldest-first.
   */
  async pollRawSince(sinceTimestampMs: number): Promise<Result<RawQueryEvent[]>> {
    try {
      // Pi-hole v6 queries.list accepts a `cursor` timestamp (seconds, float).
      const sinceSeconds = sinceTimestampMs / 1000;
      const response = await this.sdk.queries.list({
        from: sinceSeconds,
        length: this.pageSize,
      } as Parameters<typeof this.sdk.queries.list>[0]);

      const items: RawQueryEvent[] = response.queries.map((entry) => ({
        event: toQueryEvent(entry),
        piholeStatus: entry.status ?? null,
      }));
      // Sort oldest-first so callers can advance the cursor with the last event's time.
      items.sort((a, b) => a.event.time - b.event.time);
      this.sessionOpen = true;
      return { ok: true, value: items };
    } catch (err) {
      const piErr = toPiholeError(err, "poll queries");
      return { ok: false, error: piErr };
    }
  }
}

/** True when Pi-hole refused a session because all API seats are in use. */
export function isSeatsExceeded(error: PiholeError): boolean {
  return error.message.toLowerCase().includes("seats exceeded");
}

/** One-line hint for the human when Pi-hole has no free API seat. */
export const SEATS_EXCEEDED_HINT =
  "Pi-hole API seats exceeded. Clear sessions in the Pi-hole admin page (Settings > API > Sessions) or wait for them to time out. Retrying.";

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

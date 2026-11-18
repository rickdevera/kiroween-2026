/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Capture summary: pure statistics over captured records.
 *
 * Domain handling is local. The mapper callback is an in-memory lookup and
 * this module makes no network calls.
 */
import type { CaptureRecord } from "./capture.js";

export interface HourBucket {
  /** Local hour of day, 0-23. */
  hour: number;
  blocked: number;
  allowed: number;
}

export interface CaptureSummary {
  total: number;
  blocked: number;
  allowed: number;
  /** blocked / total, or 0 when empty. */
  blockedRatio: number;
  /** Hours that have traffic, in local time. */
  perHour: HourBucket[];
  statusBreakdown: Array<{ status: string; count: number }>;
  /** Highest query count in any one-minute window, and the window start (ms). */
  peakPerMinute: { count: number; startMs: number } | undefined;
  /** Highest query count in any one-second window, and the window start (ms). */
  peakPerSecond: { count: number; startMs: number } | undefined;
  /** One-minute windows whose count is at least mean + 2 standard deviations. */
  bursts: Array<{ startMs: number; count: number }>;
  distinctBlockedDomains: number;
  topDomains: Array<{ domain: string; count: number }>;
  topBlockedDomains: Array<{ domain: string; count: number }>;
  topClients: Array<{ client: string; count: number }>;
  /** Share of distinct blocked domains (after normalizing) that the mapper resolves as known. */
  mapperCoverage: { known: number; total: number; ratio: number };
}

function sortedCounts(counts: Map<string, number>): Array<[string, number]> {
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
}

function peak(buckets: Map<number, number>, size: number) {
  let best: { count: number; startMs: number } | undefined;
  for (const [idx, count] of buckets) {
    if (!best || count > best.count || (count === best.count && idx * size < best.startMs)) {
      best = { count, startMs: idx * size };
    }
  }
  return best;
}

function bump<K>(m: Map<K, number>, k: K): void {
  m.set(k, (m.get(k) ?? 0) + 1);
}

/**
 * Summarizes records. `normalize` maps a raw domain to its registrable domain;
 * `isKnown` reports whether the local mapper resolves that normalized domain.
 */
export function summarize(
  records: ReadonlyArray<CaptureRecord>,
  normalize: (domain: string) => string,
  isKnown: (normalizedDomain: string) => boolean,
  topCount = 10,
): CaptureSummary {
  let blocked = 0;
  const hours: HourBucket[] = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    blocked: 0,
    allowed: 0,
  }));
  const statuses = new Map<string, number>();
  const minutes = new Map<number, number>();
  const seconds = new Map<number, number>();
  const domains = new Map<string, number>();
  const blockedDomains = new Map<string, number>();
  const clients = new Map<string, number>();

  for (const r of records) {
    const isBlocked = r.status === "blocked";
    if (isBlocked) blocked++;
    const bucket = hours[new Date(r.time).getHours()];
    if (bucket) {
      if (isBlocked) bucket.blocked++;
      else bucket.allowed++;
    }
    bump(statuses, r.piholeStatus ?? "(none)");
    bump(minutes, Math.floor(r.time / 60_000));
    bump(seconds, Math.floor(r.time / 1000));
    const d = r.domain.toLowerCase();
    bump(domains, d);
    if (isBlocked) bump(blockedDomains, d);
    bump(clients, r.client);
  }

  const total = records.length;

  // Bursts: minute windows at or above mean + 2 sd, over minutes that have traffic.
  const counts = [...minutes.values()];
  const mean = counts.length ? counts.reduce((a, b) => a + b, 0) / counts.length : 0;
  const variance = counts.length
    ? counts.reduce((a, b) => a + (b - mean) ** 2, 0) / counts.length
    : 0;
  const threshold = mean + 2 * Math.sqrt(variance);
  const bursts =
    variance === 0
      ? []
      : [...minutes.entries()]
          .filter(([, c]) => c >= threshold)
          .sort((a, b) => a[0] - b[0])
          .map(([idx, count]) => ({ startMs: idx * 60_000, count }));

  const normalizedBlocked = new Set([...blockedDomains.keys()].map(normalize));
  let known = 0;
  for (const d of normalizedBlocked) if (isKnown(d)) known++;

  return {
    total,
    blocked,
    allowed: total - blocked,
    blockedRatio: total === 0 ? 0 : blocked / total,
    perHour: hours.filter((h) => h.blocked + h.allowed > 0),
    statusBreakdown: sortedCounts(statuses).map(([status, count]) => ({ status, count })),
    peakPerMinute: peak(minutes, 60_000),
    peakPerSecond: peak(seconds, 1000),
    bursts,
    distinctBlockedDomains: blockedDomains.size,
    topDomains: sortedCounts(domains)
      .slice(0, topCount)
      .map(([domain, count]) => ({ domain, count })),
    topBlockedDomains: sortedCounts(blockedDomains)
      .slice(0, topCount)
      .map(([domain, count]) => ({ domain, count })),
    topClients: sortedCounts(clients)
      .slice(0, topCount)
      .map(([client, count]) => ({ client, count })),
    mapperCoverage: {
      known,
      total: normalizedBlocked.size,
      ratio: normalizedBlocked.size === 0 ? 0 : known / normalizedBlocked.size,
    },
  };
}

/** Formats a summary as plain text for the terminal. */
export function formatSummary(s: CaptureSummary): string {
  const pct = (x: number) => (x * 100).toFixed(1) + "%";
  const when = (ms: number) => new Date(ms).toISOString();
  const L: string[] = [];
  L.push(
    `Queries: ${s.total}  blocked: ${s.blocked}  allowed: ${s.allowed}  blocked ratio: ${pct(s.blockedRatio)}`,
  );
  L.push("", "Per hour (local time):");
  for (const h of s.perHour) {
    const t = h.blocked + h.allowed;
    L.push(
      `  ${String(h.hour).padStart(2, "0")}:00  total ${t}  blocked ${h.blocked}  allowed ${h.allowed}  ratio ${pct(h.blocked / t)}`,
    );
  }
  L.push("", "Status breakdown:");
  for (const b of s.statusBreakdown) L.push(`  ${b.status}: ${b.count}`);
  L.push("", "Peak rates:");
  L.push(
    s.peakPerMinute
      ? `  per minute: ${s.peakPerMinute.count} at ${when(s.peakPerMinute.startMs)}`
      : "  per minute: n/a",
  );
  L.push(
    s.peakPerSecond
      ? `  per second: ${s.peakPerSecond.count} at ${when(s.peakPerSecond.startMs)}`
      : "  per second: n/a",
  );
  L.push("", "Bursts (minutes at or above mean + 2 sd):");
  if (s.bursts.length === 0) L.push("  none");
  for (const b of s.bursts) L.push(`  ${when(b.startMs)}  ${b.count}`);
  L.push("", `Distinct blocked domains: ${s.distinctBlockedDomains}`);
  L.push("", "Top domains:");
  for (const d of s.topDomains) L.push(`  ${d.count}  ${d.domain}`);
  L.push("", "Top blocked domains:");
  for (const d of s.topBlockedDomains) L.push(`  ${d.count}  ${d.domain}`);
  L.push("", "Top clients:");
  for (const c of s.topClients) L.push(`  ${c.count}  ${c.client}`);
  L.push(
    "",
    `Origin-mapper coverage of blocked domains: ${s.mapperCoverage.known}/${s.mapperCoverage.total} (${pct(s.mapperCoverage.ratio)})`,
  );
  return L.join("\n");
}

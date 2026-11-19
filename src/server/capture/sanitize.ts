/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Sanitized demo dataset builder (R2, R2.6).
 *
 * Turns capture records into a dataset that is safe to bundle: blocked queries
 * only, each reduced to a domain and a time offset. Client, id, allowed events,
 * and Pi-hole status are dropped. Pure functions, no I/O, no network (R1.5).
 *
 * Personal-looking domains are handled by an allow-list: a record is kept only
 * when its registrable domain (eTLD+1) is a known tracker according to the
 * caller-supplied predicate (the origin dataset). The kept domain is the
 * registrable domain, so host labels that could carry a device name, user name,
 * or token are cut off.
 */
import type { CaptureRecord } from "./capture.js";
/** One sanitized event: normalized domain and ms since the first kept event. */
export interface DemoDatasetEvent {
  offsetMs: number;
  domain: string;
}
/** The bundled dataset file. No absolute timestamps, so no capture date leaks. */
export interface DemoDataset {
  version: 1;
  events: DemoDatasetEvent[];
}
/** Counts of what was dropped, by reason. */
export interface SanitizeStats {
  input: number;
  kept: number;
  droppedAllowed: number;
  droppedNotBlocked: number;
  droppedNotAllowListed: number;
  droppedLocalOrIp: number;
}
export interface SanitizeResult {
  dataset: DemoDataset;
  stats: SanitizeStats;
}
const LOCAL_SUFFIXES = [
  ".local",
  ".lan",
  ".home",
  ".home.arpa",
  ".internal",
  ".localdomain",
  ".localhost",
  ".arpa",
  ".corp",
  ".intranet",
];
/** True for IP literals, single-label hosts, and private or reverse-DNS names. */
export function isLocalOrIp(domain: string): boolean {
  const d = domain.toLowerCase().replace(/\.+$/, "");
  if (d === "" || !d.includes(".")) return true;
  if (d.includes(":")) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(d)) return true;
  return LOCAL_SUFFIXES.some((s) => d.endsWith(s));
}
/**
 * Builds the sanitized dataset.
 *
 * @param records       capture records, any order
 * @param normalize     domain to registrable domain (the project normalizer)
 * @param isKnownTracker allow-list predicate over the normalized domain
 */
export function sanitizeCapture(
  records: ReadonlyArray<CaptureRecord>,
  normalize: (domain: string) => string,
  isKnownTracker: (normalizedDomain: string) => boolean,
): SanitizeResult {
  const stats: SanitizeStats = {
    input: records.length,
    kept: 0,
    droppedAllowed: 0,
    droppedNotBlocked: 0,
    droppedNotAllowListed: 0,
    droppedLocalOrIp: 0,
  };
  const kept: Array<{ time: number; domain: string; index: number }> = [];
  records.forEach((r, index) => {
    if (r.status === "allowed") {
      stats.droppedAllowed++;
      return;
    }
    if (r.status !== "blocked") {
      stats.droppedNotBlocked++;
      return;
    }
    if (isLocalOrIp(r.domain)) {
      stats.droppedLocalOrIp++;
      return;
    }
    const domain = normalize(r.domain);
    if (isLocalOrIp(domain)) {
      stats.droppedLocalOrIp++;
      return;
    }
    if (!isKnownTracker(domain)) {
      stats.droppedNotAllowListed++;
      return;
    }
    kept.push({ time: r.time, domain, index });
  });
  // Stable time order. Offsets keep the original gaps.
  kept.sort((a, b) => a.time - b.time || a.index - b.index);
  const first = kept[0]?.time ?? 0;
  stats.kept = kept.length;
  return {
    dataset: {
      version: 1,
      events: kept.map((k) => ({ offsetMs: k.time - first, domain: k.domain })),
    },
    stats,
  };
}

/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Sanitized demo dataset builder (R2.6, R2.13).
 *
 * Turns capture records into a dataset that is safe to bundle and keeps the
 * capture's real timing and block rate. Every record is kept except local-name
 * and IP-address lookups, as `{offsetMs, status, domain}`. Client, id and
 * Pi-hole status are dropped. Pure functions, no I/O, no network (R1.5).
 *
 * Domains: a blocked record keeps its registrable domain (eTLD+1) only when
 * the caller-supplied allow-list predicate (the origin dataset) knows it. Every
 * other kept record gets a numbered placeholder under `.invalid` from a fixed
 * set (`allowed-N.invalid`, `blocked-N.invalid`, N in 0..PLACEHOLDERS_PER_KIND-1).
 * The number is a hash of the registrable domain, so the same real domain
 * always gets the same placeholder. No real allowed domain, no unlisted blocked
 * domain and no client name reaches the output.
 */
import type { CaptureRecord } from "./capture.js";
import { fnv1a32 } from "../mapper/hash.js";
/** Placeholder names per kind (allowed, blocked). */
export const PLACEHOLDERS_PER_KIND = 100;
/** One sanitized event: ms since the first kept event, real status, and a safe domain. */
export interface DemoDatasetEvent {
  offsetMs: number;
  status: "blocked" | "allowed";
  domain: string;
}
/**
 * The bundled dataset file. `startTime` is the epoch ms of the first kept event, so demo mode can
 * show the capture's real dates; it is absent when no event is kept. Events carry offsets only.
 */
export interface DemoDataset {
  version: 1;
  startTime?: number;
  events: DemoDatasetEvent[];
}
/** Counts by outcome. */
export interface SanitizeStats {
  input: number;
  kept: number;
  keptBlocked: number;
  keptAllowed: number;
  /** Blocked events that kept their real (allow-listed) registrable domain. */
  keptBlockedReal: number;
  /** Blocked events given a `blocked-N.invalid` placeholder. */
  keptBlockedPlaceholder: number;
  droppedLocalOrIp: number;
}
export interface SanitizeResult {
  dataset: DemoDataset;
  stats: SanitizeStats;
}
/** True for a `.invalid` placeholder domain (R2.13). */
export function isPlaceholder(domain: string): boolean {
  return domain.endsWith(".invalid");
}
/** The stable placeholder for a registrable domain of the given kind. */
export function placeholderFor(kind: "blocked" | "allowed", normalizedDomain: string): string {
  return `${kind}-${fnv1a32(normalizedDomain) % PLACEHOLDERS_PER_KIND}.invalid`;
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
 * @param records        capture records, any order
 * @param normalize      domain to registrable domain (the project normalizer)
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
    keptBlocked: 0,
    keptAllowed: 0,
    keptBlockedReal: 0,
    keptBlockedPlaceholder: 0,
    droppedLocalOrIp: 0,
  };
  const kept: Array<{
    time: number;
    status: "blocked" | "allowed";
    domain: string;
    index: number;
  }> = [];
  records.forEach((r, index) => {
    if (r.status !== "blocked" && r.status !== "allowed") return;
    if (isLocalOrIp(r.domain)) {
      stats.droppedLocalOrIp++;
      return;
    }
    const normalized = normalize(r.domain);
    if (isLocalOrIp(normalized)) {
      stats.droppedLocalOrIp++;
      return;
    }
    let domain: string;
    if (r.status === "blocked") {
      stats.keptBlocked++;
      if (isKnownTracker(normalized)) {
        stats.keptBlockedReal++;
        domain = normalized;
      } else {
        stats.keptBlockedPlaceholder++;
        domain = placeholderFor("blocked", normalized);
      }
    } else {
      stats.keptAllowed++;
      domain = placeholderFor("allowed", normalized);
    }
    kept.push({ time: r.time, status: r.status, domain, index });
  });
  // Stable time order. Offsets keep the original gaps.
  kept.sort((a, b) => a.time - b.time || a.index - b.index);
  const first = kept[0]?.time ?? 0;
  stats.kept = kept.length;
  const events = kept.map((k) => ({
    offsetMs: k.time - first,
    status: k.status,
    domain: k.domain,
  }));
  const dataset: DemoDataset =
    kept.length > 0 ? { version: 1, startTime: first, events } : { version: 1, events };
  return { dataset, stats };
}

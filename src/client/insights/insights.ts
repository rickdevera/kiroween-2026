/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import type { BoardEvent } from "../board/types.js";

/** Label for a blocked query whose company or client is not known. */
export const UNIDENTIFIED = "unidentified";

/** Everything the panel can show about one blocked query (R7.3). */
export interface InsightRecord {
  id: string;
  domain: string;
  company: string;
  /** Country code, or "Unknown" when the origin mapper used its fallback. */
  origin: string;
  client: string;
}

export interface InsightStore {
  /** Newest last. Bounded by maxRecords so a long session does not grow without limit. */
  records: Map<string, InsightRecord>;
  domains: Map<string, number>;
  companies: Map<string, number>;
  clients: Map<string, number>;
  maxRecords: number;
}

export interface TopEntry {
  name: string;
  count: number;
}

export type InsightKind = "domain" | "company" | "client";

export function createInsights(maxRecords = 500): InsightStore {
  return {
    records: new Map(),
    domains: new Map(),
    companies: new Map(),
    clients: new Map(),
    maxRecords: Math.max(1, Math.floor(maxRecords)),
  };
}

function bump(m: Map<string, number>, key: string): void {
  m.set(key, (m.get(key) ?? 0) + 1);
}

/** True for a `.invalid` placeholder domain from the sanitized demo dataset (R2.13). */
export function isPlaceholderDomain(domain: string): boolean {
  return domain.endsWith(".invalid");
}

/**
 * Count one event. Only blocked events carrying a domain count: the panel is about zombies.
 * `.invalid` placeholders stay out of the lists; the HUD totals still count them (R7.5).
 */
export function recordInsight(s: InsightStore, ev: BoardEvent): void {
  if (ev.status !== "blocked" || ev.domain === undefined || ev.domain === "") return;
  if (isPlaceholderDomain(ev.domain)) return;
  const rec: InsightRecord = {
    id: ev.id,
    domain: ev.domain,
    company: ev.company ?? UNIDENTIFIED,
    origin: ev.country ?? "Unknown",
    client: ev.client ?? UNIDENTIFIED,
  };
  bump(s.domains, rec.domain);
  bump(s.companies, rec.company);
  bump(s.clients, rec.client);
  s.records.delete(rec.id);
  s.records.set(rec.id, rec);
  while (s.records.size > s.maxRecords) {
    const oldest = s.records.keys().next();
    if (oldest.done) break;
    s.records.delete(oldest.value);
  }
}

/** Highest counts first. Ties sort by name so the order is stable. */
export function topN(m: ReadonlyMap<string, number>, n: number): TopEntry[] {
  return [...m.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .slice(0, Math.max(0, n));
}

/** Plain-language lines for the summary (R7.2). */
export function summaryLines(s: InsightStore): string[] {
  const client = topN(s.clients, 1)[0];
  if (!client) return ["No zombies yet. All quiet."];
  const lines = [client.name + " sent the most zombies so far (" + client.count + ")."];
  const domain = topN(s.domains, 1)[0];
  if (domain) lines.push(domain.name + " was blocked the most (" + domain.count + " times).");
  const company = topN(s.companies, 2).find((c) => c.name !== UNIDENTIFIED);
  if (company) lines.push("Most trackers came from " + company.name + " (" + company.count + ").");
  return lines;
}

/** Details for a zombie, by event id (R7.3). Undefined when the record has aged out. */
export function detailsForId(s: InsightStore, id: string): InsightRecord | undefined {
  return s.records.get(id);
}

/** Details for a list item: the most recent blocked query that matches it. */
export function detailsForItem(
  s: InsightStore,
  kind: InsightKind,
  name: string,
): InsightRecord | undefined {
  const recs = [...s.records.values()];
  for (let i = recs.length - 1; i >= 0; i--) {
    const r = recs[i];
    if (r && r[kind] === name) return r;
  }
  return undefined;
}

/** Text lines for the detail box. */
export function detailLines(r: InsightRecord): string[] {
  return [
    "Domain: " + r.domain,
    "Company: " + r.company,
    "Origin: " + (r.origin === "Unknown" ? UNIDENTIFIED : r.origin),
    "Client: " + r.client,
  ];
}

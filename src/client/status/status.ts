/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */

/** Rolling window length in milliseconds. */
export const WINDOW_MS = 60_000;

export type Defcon = 1 | 2 | 3 | 4 | 5;

/**
 * Block-rate floors for each level, from the calmest (5) down to the most alarmed (1).
 * A level applies when blockRate >= its floor and below the next one.
 */
const DEFCON_FLOORS: readonly { level: Defcon; floor: number }[] = [
  { level: 1, floor: 0.8 },
  { level: 2, floor: 0.6 },
  { level: 3, floor: 0.4 },
  { level: 4, floor: 0.2 },
  { level: 5, floor: 0 },
];

export interface StatusState {
  /** Events inside the window, oldest first. */
  window: { time: number; status: "blocked" | "allowed" }[];
  blocked: number;
  allowed: number;
  downed: number;
  breached: number;
}

export interface Totals {
  /** Always blocked + allowed. */
  queries: number;
  blocked: number;
  allowed: number;
  downed: number;
  breached: number;
}

export interface StatusSnapshot {
  windowMs: number;
  /** Blocked share of events inside the window, in [0,1]. 0 when the window is empty. */
  blockRate: number;
  defcon: Defcon;
  totals: Totals;
}

export function createStatus(): StatusState {
  return { window: [], blocked: 0, allowed: 0, downed: 0, breached: 0 };
}

/** DEFCON for a block rate. 5 is calm, 1 is most alarmed. A higher rate never gives a higher number. */
export function defconFor(blockRate: number): Defcon {
  const r = Number.isFinite(blockRate) ? Math.min(1, Math.max(0, blockRate)) : 0;
  for (const { level, floor } of DEFCON_FLOORS) if (r >= floor) return level;
  return 5;
}

function prune(s: StatusState, now: number): void {
  let n = 0;
  while (n < s.window.length && (s.window[n]?.time ?? Infinity) <= now - WINDOW_MS) n += 1;
  if (n > 0) s.window.splice(0, n);
}

/** Record one query event at time (ms). */
export function recordEvent(s: StatusState, time: number, status: "blocked" | "allowed"): void {
  s.window.push({ time, status });
  if (status === "blocked") s.blocked += 1;
  else s.allowed += 1;
  prune(s, time);
}

export function recordDowned(s: StatusState, n = 1): void {
  s.downed += n;
}

export function recordBreach(s: StatusState, n = 1): void {
  s.breached += n;
}

/** Status as of now (ms). Old events leave the window; totals keep counting. */
export function snapshot(s: StatusState, now: number): StatusSnapshot {
  prune(s, now);
  const inWindow = s.window.length;
  const blockedInWindow = s.window.filter((e) => e.status === "blocked").length;
  const blockRate = inWindow === 0 ? 0 : blockedInWindow / inWindow;
  return {
    windowMs: WINDOW_MS,
    blockRate,
    defcon: defconFor(blockRate),
    totals: {
      queries: s.blocked + s.allowed,
      blocked: s.blocked,
      allowed: s.allowed,
      downed: s.downed,
      breached: s.breached,
    },
  };
}

/** One-line plain-text readouts for the board. */
export function statusLines(snap: StatusSnapshot, autoDefense: boolean): string[] {
  const t = snap.totals;
  return [
    "DEFCON " + snap.defcon + "  (block rate " + Math.round(snap.blockRate * 100) + "%)",
    "Queries " + t.queries + "  Blocked " + t.blocked + "  Allowed " + t.allowed,
    "Zombies downed " + t.downed + "  Breaches " + t.breached,
    "Auto-defense " + (autoDefense ? "ON" : "OFF"),
  ];
}

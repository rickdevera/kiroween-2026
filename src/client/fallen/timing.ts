/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { EXPLOSION_DURATION_MS } from "../board/defenseConfig.js";
import { tryFlash } from "../status/flashBudget.js";
import type { FlashBudget } from "../status/flashBudget.js";
import { FALLEN_COUNT_MAX, FALLEN_FLASH_MS, FALLEN_FLASH_PEAK } from "../tuning.js";
/**
 * Whacked! panel counts (R12.2-R12.5, R12.7, R12.8). Pure state and functions of (state, now),
 * no DOM. `now` is wall-clock milliseconds (performance.now()), never replay time (R12.2).
 *
 * One count per manifest face, each in 0..FALLEN_COUNT_MAX, rolling over to 0. A destroyed
 * zombie's cell is its face index mod the face count (R4.5); its count changes
 * `FALLEN_DELAY_MS` after the destruction, when the explosion has finished. At that moment the
 * cell asks the shared flash budget for a brief flash below full white, and skips it when the
 * budget is spent, reduced motion is on, or the panel is hidden. No destruction is dropped.
 *
 * Only a face index enters here, never a domain (R12.1). Confirmed hits counts every destruction
 * at once, does not roll over, and is read by nothing else: no Pi-hole total, game score or
 * Threat Level (R12.7, R12.8).
 */
/** Delay after the destruction before the count changes: the explosion length (R12.2). */
export const FALLEN_DELAY_MS = EXPLOSION_DURATION_MS;
export interface FallenState {
  /** Hit count per manifest face, in manifest order (R12.1, R12.3). */
  counts: number[];
  /** Count changes still waiting for their explosion to finish, oldest first. */
  pending: { cell: number; dueAt: number }[];
  /** Wall time of each cell's last granted flash. */
  flashAt: (number | undefined)[];
  /** Zombies destroyed on the board (R12.7). */
  confirmedHits: number;
}
/** Fresh counts, all 0, for a manifest of `faceCount` faces (R12.3: 0 when the board starts). */
export function createFallen(faceCount: number): FallenState {
  const n = Math.max(0, Math.floor(faceCount));
  return {
    counts: Array.from({ length: n }, () => 0),
    pending: [],
    flashAt: Array.from({ length: n }, () => undefined),
    confirmedHits: 0,
  };
}
/** The count after n: `(n + 1) mod 1000`, so the count after 999 is 0 (R12.3). */
export function nextCount(n: number): number {
  return (n + 1) % (FALLEN_COUNT_MAX + 1);
}
/** A count as exactly 3 digits, `000` to `999` (R12.3). */
export function countText(n: number): string {
  return String(n).padStart(3, "0");
}
/**
 * The cell for a face index: faceIndex mod the face count, the same face the zombie was drawn
 * with (R4.5). Undefined when there is no face index or no faces.
 */
export function cellFor(faceIndex: number | undefined, faceCount: number): number | undefined {
  if (faceIndex === undefined || faceCount <= 0) return undefined;
  const i = Number.isFinite(faceIndex) ? Math.max(0, Math.floor(faceIndex)) : 0;
  return i % faceCount;
}
/** The matrix shape: 2 columns and ceil(n / 2) rows (R12.1). */
export function gridShape(faceCount: number): { columns: number; rows: number } {
  return { columns: 2, rows: Math.ceil(Math.max(0, faceCount) / 2) };
}
/**
 * Record one destroyed zombie at wall time now. Confirmed hits counts it at once. A zombie with
 * a face also schedules its cell's count change for when the explosion finishes (R12.2).
 */
export function recordDestroyed(s: FallenState, faceIndex: number | undefined, now: number): void {
  s.confirmedHits += 1;
  const cell = cellFor(faceIndex, s.counts.length);
  if (cell !== undefined) s.pending.push({ cell, dueAt: now + FALLEN_DELAY_MS });
}
export interface FallenStep {
  /** Cells whose count changed at this step. */
  changed: number[];
  /** The changed cells that got a flash from the budget. */
  flashed: number[];
}
/**
 * Advance to wall time now: apply every count change that is due. Each changed cell asks the
 * shared budget once for a flash, so it counts with the HUD pulse (R12.4). No flash, and no ask,
 * under reduced motion (R12.5) or while the panel is hidden; the counts change all the same.
 */
export function stepFallen(
  s: FallenState,
  now: number,
  reducedMotion: boolean,
  budget?: FlashBudget,
  shown = true,
): FallenStep {
  const changed: number[] = [];
  let n = 0;
  while (n < s.pending.length && (s.pending[n]?.dueAt ?? Infinity) <= now) {
    const p = s.pending[n];
    n += 1;
    if (!p) continue;
    s.counts[p.cell] = nextCount(s.counts[p.cell] ?? 0);
    if (!changed.includes(p.cell)) changed.push(p.cell);
  }
  if (n > 0) s.pending.splice(0, n);
  const flashed: number[] = [];
  if (shown && !reducedMotion) {
    for (const cell of changed) {
      if (budget && !tryFlash(budget, now)) continue;
      s.flashAt[cell] = now;
      flashed.push(cell);
    }
  }
  return { changed, flashed };
}
/** Flash strength at t ms after the flash began: a soft rise and fall, then 0. */
export function flashLevel(t: number): number {
  if (!(t >= 0) || t >= FALLEN_FLASH_MS) return 0;
  return FALLEN_FLASH_PEAK * Math.sin((Math.PI * t) / FALLEN_FLASH_MS);
}
/** A cell's brightening at now, in [0, FALLEN_FLASH_PEAK]. Never 1, so never full white. */
export function cellFlash(s: FallenState, cell: number, now: number): number {
  const at = s.flashAt[cell];
  return at === undefined ? 0 : flashLevel(now - at);
}

/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { FLASH_BUDGET_PER_S } from "../tuning.js";
/**
 * Shared flash budget (R6.6, R12.4). Every flashing thing on screen draws from one budget so the
 * total stays within `FLASH_BUDGET_PER_S` in any one-second window.
 *
 * Two kinds of user:
 *  - a steady rate, such as the HUD pulse: `reserveRate` holds ceil(rate) flashes in every second
 *    for as long as the rate is set.
 *  - single flashes, such as a Whacked! panel cell whose count changed: `tryFlash` grants one
 *    only when it fits beside the reserved rates and the flashes of the last second.
 *
 * Times are wall-clock milliseconds, never replay time. Pure state, no DOM.
 */
export const FLASH_WINDOW_MS = 1000;
export interface FlashBudget {
  limit: number;
  /** Steady rates in flashes per second, by user id. */
  rates: Map<string, number>;
  /** Times of granted single flashes, oldest first. */
  flashes: number[];
}
export function createFlashBudget(limit: number = FLASH_BUDGET_PER_S): FlashBudget {
  return { limit, rates: new Map(), flashes: [] };
}
/** Most flashes a steady rate (per second) can put in any one-second window. */
export function flashesPerWindow(rate: number): number {
  return Number.isFinite(rate) && rate > 0 ? Math.ceil(rate) : 0;
}
function prune(b: FlashBudget, now: number): void {
  let n = 0;
  while (n < b.flashes.length && (b.flashes[n] ?? Infinity) <= now - FLASH_WINDOW_MS) n += 1;
  if (n > 0) b.flashes.splice(0, n);
}
function reservedExcept(b: FlashBudget, id?: string): number {
  let total = 0;
  for (const [key, rate] of b.rates) if (key !== id) total += flashesPerWindow(rate);
  return total;
}
/** Flashes counted against the budget in the window ending at now. */
export function flashesInUse(b: FlashBudget, now: number): number {
  prune(b, now);
  return reservedExcept(b) + b.flashes.length;
}
/**
 * Set a steady rate for one user. Returns the rate granted: the rate asked for when it fits,
 * else the largest whole rate that fits, down to 0. A rate of 0 releases the reservation.
 */
export function reserveRate(b: FlashBudget, id: string, rate: number, now: number): number {
  prune(b, now);
  const wanted = Number.isFinite(rate) && rate > 0 ? rate : 0;
  const room = Math.max(0, b.limit - reservedExcept(b, id) - b.flashes.length);
  const granted = flashesPerWindow(wanted) <= room ? wanted : room;
  if (granted > 0) b.rates.set(id, granted);
  else b.rates.delete(id);
  return granted;
}
/** Ask for one flash at now. True and recorded when it fits; false and nothing recorded when not. */
export function tryFlash(b: FlashBudget, now: number): boolean {
  prune(b, now);
  if (reservedExcept(b) + b.flashes.length + 1 > b.limit) return false;
  b.flashes.push(now);
  return true;
}

/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { ALLOWED_ARC_CAP, ZOMBIE_CAP } from "../tuning.js";
/** Most things drawn on the board at once: zombies plus allowed arcs (R4.4). */
export const ON_SCREEN_CAP = ZOMBIE_CAP + ALLOWED_ARC_CAP;
/**
 * Deterministic 1-in-N sampling. `count` is how many events have arrived at the cap so far,
 * counting this one from 1. True for every Nth. A counter, not a random draw, so runs repeat.
 */
export function sampled(count: number, every: number): boolean {
  return count % Math.max(1, Math.floor(every)) === 0;
}

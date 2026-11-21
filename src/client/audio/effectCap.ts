/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/** Most sound effects that may play at once (R8.17). */
export const MAX_EFFECTS = 5;

export interface EffectTracker {
  /**
   * Ask to start an effect at time `now` (seconds) that lasts `durationSec`. Returns true and
   * records it when fewer than the cap are still playing. Returns false, and records nothing,
   * when the cap is reached. A new effect that does not fit is dropped; playing ones are not cut.
   */
  tryStart: (now: number, durationSec: number) => boolean;
  /** How many recorded effects are still playing at `now`. */
  active: (now: number) => number;
}

/** Pure bookkeeping for the overlap cap. It touches no audio API. */
export function createEffectTracker(max: number = MAX_EFFECTS): EffectTracker {
  let ends: number[] = [];
  const prune = (now: number): void => {
    ends = ends.filter((end) => end > now);
  };
  return {
    tryStart: (now, durationSec) => {
      prune(now);
      if (ends.length >= max) return false;
      ends.push(now + Math.max(0, durationSec));
      return true;
    },
    active: (now) => {
      prune(now);
      return ends.length;
    },
  };
}

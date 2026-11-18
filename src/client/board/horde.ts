/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */

/** Most things drawn on the board at once: individual objects plus sampled horde heads (R4.4). */
export const ON_SCREEN_CAP = 48;

/** Most horde heads drawn as a sample of the overflow. */
export const HORDE_SAMPLE_MAX = 8;

/** Cap on individually animated objects. The remaining budget is kept for the horde sample. */
export const VISIBLE_OBJECT_CAP = ON_SCREEN_CAP - HORDE_SAMPLE_MAX;

/**
 * How many horde heads to draw. The sample never exceeds the horde itself, the sample maximum,
 * or the room left under the on-screen cap. It only affects drawing: the horde count is not changed.
 */
export function hordeSampleCount(horde: number, visible: number): number {
  const h = Math.max(0, Math.floor(horde));
  const room = Math.max(0, ON_SCREEN_CAP - Math.max(0, visible));
  return Math.min(h, HORDE_SAMPLE_MAX, room);
}

/** Fixed offsets (pixels) for sampled heads in a compact two-row cluster. Same index, same slot. */
export function hordeSlot(index: number): { dx: number; dy: number } {
  const perRow = Math.ceil(HORDE_SAMPLE_MAX / 2);
  const row = Math.floor(index / perRow);
  const col = index % perRow;
  return { dx: (col - (perRow - 1) / 2) * 14 + (row === 1 ? 7 : 0), dy: row * -12 };
}

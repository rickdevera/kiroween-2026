/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import type { BoardSound } from "./board.js";
/** The three counters the sound wiring reads. Counts only: no zombie, event, or domain. */
export interface SoundCounts {
  score: number;
  shot: number;
  detonated: number;
}
/**
 * Play the sounds for one frame, from how the counters rose (R8.10, R8.15, R8.16).
 * A user hit raises score and shot: it plays the Explosion. An auto-defense hit raises shot only,
 * and a perimeter auto-detonation raises detonated. Both play through playAutoDetonation, so the
 * module's option decides whether they are heard.
 */
export function playFrameSounds(sound: BoardSound, before: SoundCounts, after: SoundCounts): void {
  const userHits = Math.max(0, after.score - before.score);
  const allHits = Math.max(0, after.shot - before.shot);
  const autoHits = Math.max(0, allHits - userHits);
  const detonations = Math.max(0, after.detonated - before.detonated);
  for (let i = 0; i < userHits; i++) sound.play("explosion");
  for (let i = 0; i < autoHits + detonations; i++) sound.playAutoDetonation();
}

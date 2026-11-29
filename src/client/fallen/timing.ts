/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { EXPLOSION_DURATION_MS } from "../board/defenseConfig.js";
import { tryFlash } from "../status/flashBudget.js";
import type { FlashBudget } from "../status/flashBudget.js";
import {
  CROSSFADE_MS,
  FALLEN_FLASH_MS,
  FALLEN_FLASH_PEAK,
  FALLEN_HOLD_MS,
  FALLEN_MAX_LAG_MS,
  FALLEN_MIN_SPACING_MS,
  FALLEN_QUEUE_CAP,
} from "../tuning.js";
/**
 * The Fallen panel timing (R12.2-R12.5, R12.7-R12.9). Pure state and functions of (now, state),
 * no DOM. `now` is wall-clock milliseconds (performance.now()), never replay time (R12.2).
 *
 * A destroyed zombie's face waits in a queue of at most `FALLEN_QUEUE_CAP`. It becomes ready
 * `FALLEN_DELAY_MS` after the destruction (the explosion has finished), is shown at least
 * `FALLEN_MIN_SPACING_MS` after the previous face, and is dropped once it could only be shown
 * later than `FALLEN_MAX_LAG_MS` after the destruction. A shown face crossfades in over
 * `CROSSFADE_MS` while the outgoing one fades out, the two opacities adding to 1. With nothing
 * waiting, the face is held `FALLEN_HOLD_MS` and then fades out over `CROSSFADE_MS`.
 *
 * Only a face index enters here, never a domain (R12.1). Confirmed hits counts destructions and
 * is read by nothing else: no Pi-hole total, game score or Threat Level (R12.7, R12.8).
 */
/** Delay after the destruction before the face may show: the explosion length (R12.2). */
export const FALLEN_DELAY_MS = EXPLOSION_DURATION_MS;
export interface FallenEntry {
  faceIndex?: number;
  /** Wall time of the destruction. */
  destroyedAt: number;
}
export interface ShownFace {
  faceIndex?: number;
  destroyedAt: number;
  shownAt: number;
  /** The incoming face's opacity at shownAt: 1 minus the outgoing face's opacity then. */
  startOpacity: number;
  /** Whether this face got a flash from the budget (never under reduced motion). */
  flash: boolean;
}
/** Fade out of the current face. `at` undefined means paused while a face waits in the queue. */
export interface FallenFade {
  at: number | undefined;
  from: number;
}
export interface FallenState {
  queue: FallenEntry[];
  current: ShownFace | undefined;
  /** The face fading out under the current one during a crossfade. */
  previous: { faceIndex?: number; shownAt: number } | undefined;
  fade: FallenFade | undefined;
  lastShownAt: number;
  /** Zombies destroyed on the board (R12.7). Dropped faces do not change it. */
  confirmedHits: number;
}
export function createFallen(): FallenState {
  return {
    queue: [],
    current: undefined,
    previous: undefined,
    fade: undefined,
    lastShownAt: -Infinity,
    confirmedHits: 0,
  };
}
/**
 * Record one destroyed zombie at wall time now. Confirmed hits always counts it. When `show` is
 * true (Halloween mode on) its face is queued; past the cap the oldest entry is dropped (R12.3).
 */
export function recordDestroyed(
  s: FallenState,
  faceIndex: number | undefined,
  now: number,
  show: boolean,
): void {
  s.confirmedHits += 1;
  if (!show) return;
  s.queue.push(faceIndex === undefined ? { destroyedAt: now } : { faceIndex, destroyedAt: now });
  while (s.queue.length > FALLEN_QUEUE_CAP) s.queue.shift();
}
/** Incoming (current) face opacity at now, before any fade out. */
function fadeInOpacity(c: ShownFace, now: number): number {
  return Math.min(1, Math.max(0, c.startOpacity + (now - c.shownAt) / CROSSFADE_MS));
}
/** The current face's opacity at now, in [0,1]. 0 when there is no face. */
export function currentOpacity(s: FallenState, now: number): number {
  const c = s.current;
  if (!c) return 0;
  const f = s.fade;
  if (!f) return fadeInOpacity(c, now);
  if (f.at === undefined) return f.from;
  return Math.min(1, Math.max(0, f.from - (now - f.at) / CROSSFADE_MS));
}
function show(
  s: FallenState,
  entry: FallenEntry,
  now: number,
  reducedMotion: boolean,
  budget?: FlashBudget,
): void {
  const out = currentOpacity(s, now);
  const prev = s.current;
  s.previous =
    prev && out > 0
      ? prev.faceIndex === undefined
        ? { shownAt: prev.shownAt }
        : { faceIndex: prev.faceIndex, shownAt: prev.shownAt }
      : undefined;
  const flash = !reducedMotion && (budget ? tryFlash(budget, now) : true);
  const next: ShownFace = {
    destroyedAt: entry.destroyedAt,
    shownAt: now,
    startOpacity: s.previous ? 1 - out : 0,
    flash,
  };
  if (entry.faceIndex !== undefined) next.faceIndex = entry.faceIndex;
  s.current = next;
  s.fade = undefined;
  s.lastShownAt = now;
}
/**
 * Advance the panel to wall time now. Drops late faces, shows the next ready face when spacing
 * allows, ends finished crossfades and fades. Reduced motion: no flash, fades stay (R12.5, R12.9).
 * A flash is taken from the shared budget, so it counts with the HUD pulse (R12.4).
 */
export function stepFallen(
  s: FallenState,
  now: number,
  reducedMotion: boolean,
  budget?: FlashBudget,
): void {
  s.queue = s.queue.filter((e) => now - e.destroyedAt <= FALLEN_MAX_LAG_MS);
  if (s.current && s.fade && s.fade.at !== undefined && currentOpacity(s, now) <= 0) {
    s.current = undefined;
    s.fade = undefined;
    s.previous = undefined;
  }
  if (s.current && s.previous && !s.fade && fadeInOpacity(s.current, now) >= 1) {
    s.previous = undefined;
  }
  const next = s.queue[0];
  if (
    next &&
    now - next.destroyedAt >= FALLEN_DELAY_MS &&
    now - s.lastShownAt >= FALLEN_MIN_SPACING_MS
  ) {
    s.queue.shift();
    show(s, next, now, reducedMotion, budget);
    return;
  }
  const c = s.current;
  if (!c) return;
  if (s.queue.length === 0) {
    if (!s.fade && now - c.shownAt >= FALLEN_HOLD_MS) {
      s.previous = undefined;
      s.fade = { at: now, from: currentOpacity(s, now) };
    } else if (s.fade && s.fade.at === undefined) {
      s.fade = { at: now, from: s.fade.from };
    }
  } else if (s.fade && s.fade.at !== undefined) {
    // A face is waiting: hold the fading face where it is so the panel does not go blank.
    s.fade = { at: undefined, from: currentOpacity(s, now) };
  }
}
/** Clear the faces on screen and waiting (Halloween mode off). Confirmed hits stays. */
export function clearFallen(s: FallenState): void {
  s.queue = [];
  s.current = undefined;
  s.previous = undefined;
  s.fade = undefined;
}
export interface FallenLayer {
  faceIndex?: number;
  /** Identity of this showing (its show time), so a renderer knows when the face changed. */
  key: number;
  opacity: number;
  /** Brightening overlay strength in [0, FALLEN_FLASH_PEAK]. Never 1, so never full white. */
  flash: number;
}
export interface FallenView {
  incoming: FallenLayer | undefined;
  outgoing: FallenLayer | undefined;
}
/** Flash strength at t ms after the face was shown: a soft rise and fall, then 0. */
export function flashLevel(t: number): number {
  if (!(t >= 0) || t >= FALLEN_FLASH_MS) return 0;
  return FALLEN_FLASH_PEAK * Math.sin((Math.PI * t) / FALLEN_FLASH_MS);
}
/**
 * Each layer's opacity and flash at now. During a crossfade the outgoing opacity is exactly
 * 1 minus the incoming one (R12.9).
 */
export function fallenView(s: FallenState, now: number): FallenView {
  const c = s.current;
  if (!c) return { incoming: undefined, outgoing: undefined };
  const opacity = currentOpacity(s, now);
  const incoming: FallenLayer = {
    key: c.shownAt,
    opacity,
    flash: c.flash ? flashLevel(now - c.shownAt) : 0,
  };
  if (c.faceIndex !== undefined) incoming.faceIndex = c.faceIndex;
  let outgoing: FallenLayer | undefined;
  if (s.previous && !s.fade && opacity < 1) {
    outgoing = { key: s.previous.shownAt, opacity: 1 - opacity, flash: 0 };
    if (s.previous.faceIndex !== undefined) outgoing.faceIndex = s.previous.faceIndex;
  }
  return { incoming, outgoing };
}

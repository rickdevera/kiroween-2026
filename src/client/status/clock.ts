/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
/**
 * Status clock (R2.8, R6.1).
 *
 * Two modes, picked per event by whether the payload carries a replay `speed` (R2.7):
 *  - wall: live and the synthetic generator. Events are recorded at the wall clock and
 *    "now" is the wall clock, as before.
 *  - replay: each event is recorded at its own original `time`, and "now" is the latest
 *    event time received, for recording and for every snapshot (including the per-frame HUD).
 * So speed, the idle-gap cap and looping never change the block rate or Threat Level after an event.
 * Pure state plus an injectable wall clock. No network.
 */
export type ClockMode = "wall" | "replay";

export interface StatusClock {
  mode: ClockMode;
  /** Latest replay event time seen, or undefined before the first replay event. */
  latest: number | undefined;
  wall: () => number;
}

/** What the clock reads from a stream message. */
export interface EventTiming {
  time?: number;
  speed?: number;
}

export function createStatusClock(wall: () => number = () => Date.now()): StatusClock {
  return { mode: "wall", latest: undefined, wall };
}

/** Replay when the payload carries a speed, else wall (R2.7, R2.8). */
export function clockModeFor(timing: EventTiming): ClockMode {
  return timing.speed === undefined ? "wall" : "replay";
}

/**
 * The time to record an incoming event at. Sets the clock mode from the event. In replay,
 * "now" moves to the event's time and never goes backward.
 */
export function eventTime(clock: StatusClock, timing: EventTiming): number {
  clock.mode = clockModeFor(timing);
  if (clock.mode === "wall") return clock.wall();
  const t = timing.time ?? clock.latest ?? clock.wall();
  clock.latest = clock.latest === undefined ? t : Math.max(clock.latest, t);
  return t;
}

/** "Now" for a snapshot: the wall clock, or the latest replay event time. */
export function clockNow(clock: StatusClock): number {
  if (clock.mode === "replay" && clock.latest !== undefined) return clock.latest;
  return clock.wall();
}

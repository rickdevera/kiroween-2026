/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
/**
 * Replay clock line (R2.7, R2.12).
 *
 * WHERE the events carry a replay speed, a small line below the DEMO MODE / REPLAY label shows
 * the real local date and time of the latest event received, e.g. "2026-11-19 14:03:27".
 * After a loop pass it shows the capture's own time (event time minus the pass shift); the
 * status clock keeps the shifted time. The text changes at most once per second on the wall
 * clock. Hidden for live and for the synthetic generator (no speed). Display only: it reads no
 * counter and changes no statistic, score or DEFCON. Pure state, no DOM, no network.
 */

/** Minimum wall-clock time between two text changes. */
export const REPLAY_CLOCK_MIN_INTERVAL_MS = 1000;

/** What the replay clock reads from a stream message. */
export interface ReplayClockInput {
  time?: number;
  speed?: number;
  passShiftMs?: number;
}

const pad = (n: number, width = 2): string => String(n).padStart(width, "0");

/** "YYYY-MM-DD HH:MM:SS" in the browser's local time zone. */
export function formatLocalDateTime(ms: number): string {
  const d = new Date(ms);
  return (
    `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  );
}

/** The capture's own time for an event: its time minus the loop-pass shift (0 on pass 0). */
export function captureTime(time: number, passShiftMs: number = 0): number {
  return time - passShiftMs;
}

/** The clock text for one message, or null when the line is hidden (no speed or no time). */
export function replayClockText(input: ReplayClockInput): string | null {
  if (input.speed === undefined || input.time === undefined) return null;
  return formatLocalDateTime(captureTime(input.time, input.passShiftMs ?? 0));
}

export interface ReplayClock {
  /** Text on screen; null means hidden. */
  shown: string | null;
  /** Latest text received and not yet shown; undefined when nothing is waiting. */
  pending: string | null | undefined;
  /** Wall time of the last change, or undefined before the first. */
  changedAt: number | undefined;
}

export function createReplayClock(): ReplayClock {
  return { shown: null, pending: undefined, changedAt: undefined };
}

/** Records the latest message. The latest one received wins, even when its time is earlier. */
export function receive(clock: ReplayClock, input: ReplayClockInput): void {
  clock.pending = replayClockText(input);
}

/**
 * Shows the pending text when at least REPLAY_CLOCK_MIN_INTERVAL_MS has passed since the last
 * change. Returns true when `shown` changed. Same text again is not a change.
 */
export function tick(clock: ReplayClock, wallNow: number): boolean {
  if (clock.pending === undefined) return false;
  if (clock.changedAt !== undefined && wallNow - clock.changedAt < REPLAY_CLOCK_MIN_INTERVAL_MS) {
    return false;
  }
  const next = clock.pending;
  clock.pending = undefined;
  if (next === clock.shown) return false;
  clock.shown = next;
  clock.changedAt = wallNow;
  return true;
}

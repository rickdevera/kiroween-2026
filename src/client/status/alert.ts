/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import {
  ALERT_HOLD_MS,
  PULSE_RATE_LEVEL_1,
  PULSE_RATE_LEVEL_2,
  PULSE_RATE_MAX,
} from "../tuning.js";
import { reserveRate } from "./flashBudget.js";
import type { FlashBudget } from "./flashBudget.js";
import type { ThreatLevel } from "./status.js";
/**
 * Threat Level HUD (R6.5-R6.7, R8.15).
 *
 * The label and the static border cue follow the computed level at once. Only the pulse waits:
 * it starts after the level has been 2 or 1 for `ALERT_HOLD_MS`, and stops after the level has
 * been above 2 for `ALERT_HOLD_MS`. A move between 2 and 1 changes the pulse rate after the same
 * hold. The hold reads the computed level and never writes it (R6.3, R6.7).
 *
 * `now` is the wall clock (for example performance.now()), never replay time (R6.6).
 * No sound anywhere in this module (R8.15).
 */
export const THREAT_LEVEL_NAMES: Readonly<Record<ThreatLevel, string>> = {
  5: "CALM",
  4: "GUARDED",
  3: "ALERT",
  2: "ELEVATED",
  1: "CRITICAL",
};
/** "Threat Level n: LABEL" (R6.5). */
export function threatLevelLabel(level: ThreatLevel): string {
  return "Threat Level " + level + ": " + THREAT_LEVEL_NAMES[level];
}
/** Levels 2 and 1 pulse and carry the border cue. */
export function isAlarm(level: ThreatLevel): level is 1 | 2 {
  return level <= 2;
}
/** Non-color cue for the HUD: a border style per alarm level, none otherwise (R6.5, R8.3). */
export type AlertCue = "none" | "elevated" | "critical";
export function alertCue(level: ThreatLevel): AlertCue {
  if (level === 1) return "critical";
  if (level === 2) return "elevated";
  return "none";
}
/** Pulses per second for an alarm level, never above `PULSE_RATE_MAX`. */
export function pulseRateFor(level: 1 | 2): number {
  return Math.min(PULSE_RATE_MAX, level === 1 ? PULSE_RATE_LEVEL_1 : PULSE_RATE_LEVEL_2);
}
export interface AlertDisplay {
  /** Last computed level seen, or undefined before the first update. */
  level: ThreatLevel | undefined;
  levelSince: number;
  /** Whether the last level seen was 2 or 1, and since when. */
  alarm: boolean;
  alarmSince: number;
  /** The level the pulse runs at, or undefined when the pulse is off. */
  pulseLevel: 1 | 2 | undefined;
}
export function createAlertDisplay(): AlertDisplay {
  return { level: undefined, levelSince: 0, alarm: false, alarmSince: 0, pulseLevel: undefined };
}
export interface AlertView {
  /** The computed level, passed through unchanged. */
  level: ThreatLevel;
  label: string;
  cue: AlertCue;
  /** Pulses per second to show. 0 means no pulse. */
  pulseRate: number;
  /** Text for the polite status region, only on the update where the level changed. */
  announce: string | undefined;
}
/** Advance the hold with the computed level at wall time now. Returns the level the pulse runs at. */
export function stepHold(d: AlertDisplay, level: ThreatLevel, now: number): 1 | 2 | undefined {
  const changed = d.level !== level;
  if (changed) {
    d.level = level;
    d.levelSince = now;
  }
  const alarm = isAlarm(level);
  if (d.alarm !== alarm) {
    d.alarm = alarm;
    d.alarmSince = now;
  }
  const bandHeld = now - d.alarmSince >= ALERT_HOLD_MS;
  if (isAlarm(level)) {
    if (d.pulseLevel === undefined) {
      if (bandHeld) d.pulseLevel = level;
    } else if (d.pulseLevel !== level && now - d.levelSince >= ALERT_HOLD_MS) {
      d.pulseLevel = level;
    }
  } else if (d.pulseLevel !== undefined && bandHeld) {
    d.pulseLevel = undefined;
  }
  return d.pulseLevel;
}
/**
 * One HUD update. Reduced motion gives no pulse; the border cue stays (R6.7). With a flash
 * budget, the pulse rate is reserved there under `HUD_PULSE_ID` and may come back lower.
 */
export const HUD_PULSE_ID = "hud-pulse";
export function updateAlert(
  d: AlertDisplay,
  level: ThreatLevel,
  now: number,
  reducedMotion: boolean,
  budget?: FlashBudget,
): AlertView {
  const previous = d.level;
  const pulseLevel = stepHold(d, level, now);
  const wanted = pulseLevel === undefined || reducedMotion ? 0 : pulseRateFor(pulseLevel);
  const pulseRate = budget ? reserveRate(budget, HUD_PULSE_ID, wanted, now) : wanted;
  return {
    level,
    label: threatLevelLabel(level),
    cue: alertCue(level),
    pulseRate: Math.min(PULSE_RATE_MAX, pulseRate),
    announce: previous !== undefined && previous !== level ? threatLevelLabel(level) : undefined,
  };
}

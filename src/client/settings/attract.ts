/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
/**
 * Attract mode (R8.31-R8.33). Pure, on the wall clock, so the cycle can be tested without a
 * browser. main.ts feeds it the time and the user's clicks, taps and key presses, and applies
 * the returned command through the `info` panel actions (R8.21). It reads no domain, event or
 * counter, never moves focus and never starts audio: its only outputs are open and close.
 */
import { ATTRACT_HIDE_MS, ATTRACT_IDLE_MS, ATTRACT_SHOW_MS } from "../tuning.js";

export const ATTRACT_CYCLE_MS = ATTRACT_SHOW_MS + ATTRACT_HIDE_MS;

export interface AttractView {
  /** Attract mode is running. */
  on: boolean;
  /** The popover should show now. */
  show: boolean;
}
/**
 * Whether attract mode is on and whether the popover shows. It starts at page load
 * (`startedAt`), ends on input, and starts again `ATTRACT_IDLE_MS` after the last input
 * (`lastInputAt`, null before any input). Each cycle shows the popover for `ATTRACT_SHOW_MS`
 * and hides it for `ATTRACT_HIDE_MS`. While the drawer or dialog is open (`blocked`), the
 * popover never shows (R8.33).
 */
export function attractView(
  now: number,
  startedAt: number,
  lastInputAt: number | null,
  blocked: boolean,
): AttractView {
  const start = lastInputAt === null ? startedAt : lastInputAt + ATTRACT_IDLE_MS;
  if (!(now >= start)) return { on: false, show: false };
  const phase = (now - start) % ATTRACT_CYCLE_MS;
  return { on: true, show: !blocked && phase < ATTRACT_SHOW_MS };
}

export interface AttractState {
  startedAt: number;
  lastInputAt: number | null;
  /** Attract mode opened the popover, or took it over, so it may close it again. */
  owned: boolean;
}
export type AttractCommand = "open-info" | "close-info" | null;
export interface AttractStep {
  state: AttractState;
  command: AttractCommand;
}
export function createAttract(now: number): AttractState {
  return { startedAt: now, lastInputAt: null, owned: false };
}
/** Only a click, tap or key press is input. Pointer movement alone is not (R8.32). */
export function isAttractInput(type: string): boolean {
  return type === "pointerdown" || type === "keydown";
}
/**
 * One clock step. Opens the popover when a show window starts, closes it when the window ends,
 * and only ever closes a popover it opened or took over during a show window.
 */
export function attractTick(
  state: AttractState,
  now: number,
  blocked: boolean,
  infoOpen: boolean,
): AttractStep {
  const view = attractView(now, state.startedAt, state.lastInputAt, blocked);
  if (view.show) {
    return { state: { ...state, owned: true }, command: infoOpen ? null : "open-info" };
  }
  if (state.owned && infoOpen) return { state: { ...state, owned: false }, command: "close-info" };
  return { state: { ...state, owned: false }, command: null };
}
/**
 * A user input event. A click, tap or key press ends attract mode and restarts the idle wait.
 * A popover attract mode opened closes, unless the input was on the popover or the (i) button,
 * which hands the popover to the user (R8.32). Pointer movement changes nothing.
 */
export function attractInput(
  state: AttractState,
  type: string,
  now: number,
  onPopover: boolean,
  infoOpen: boolean,
): AttractStep {
  if (!isAttractInput(type)) return { state, command: null };
  const next: AttractState = { ...state, lastInputAt: now, owned: false };
  const close = state.owned && infoOpen && !onPopover;
  return { state: next, command: close ? "close-info" : null };
}

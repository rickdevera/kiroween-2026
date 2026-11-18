/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { findHit } from "./defense.js";
import { moveCursor } from "./keyboard.js";
import type { Point } from "./projection.js";
/** What the board knows about input (R5.6, R5.7). */
export interface CrosshairInput {
  /** The pointer is over the canvas, that is, over the map. */
  pointerOverMap: boolean;
  /** The pointer is over another element: the HUD, the drawer or the controls. */
  pointerOverUi: boolean;
  /** The canvas has keyboard focus. */
  canvasFocused: boolean;
}
export type CrosshairSource = "pointer" | "keyboard" | "none";
/**
 * Which input controls the crosshair. The pointer wins while it is over the map. Over any other
 * element the crosshair is hidden so the normal cursor shows. Otherwise the crosshair shows only
 * while the canvas has focus, and the keyboard moves it.
 */
export function crosshairSource(s: CrosshairInput): CrosshairSource {
  if (s.pointerOverMap) return "pointer";
  if (s.pointerOverUi) return "none";
  return s.canvasFocused ? "keyboard" : "none";
}
/** Keep a point inside the canvas. A point that is not finite goes to the canvas center. */
export function clampToCanvas(p: Point, w: number, h: number): Point {
  const x = Number.isFinite(p.x) ? p.x : w / 2;
  const y = Number.isFinite(p.y) ? p.y : h / 2;
  return { x: Math.min(w, Math.max(0, x)), y: Math.min(h, Math.max(0, y)) };
}
/**
 * Crosshair position after a key press, or undefined when the key does not move it. While the
 * pointer is over the map the pointer owns the crosshair, so arrow keys do nothing.
 */
export function cursorAfterKey(
  input: CrosshairInput,
  cur: Point,
  key: string,
  w: number,
  h: number,
): Point | undefined {
  if (input.pointerOverMap) return undefined;
  return moveCursor(clampToCanvas(cur, w, h), key, w, h);
}
/** Lock-on: the crosshair is within the hitbox of an inbound zombie. Uses findHit, as a shot does. */
export function lockOn(cursor: Point, inbound: readonly Point[]): boolean {
  return findHit(cursor, inbound) >= 0;
}
/** Look of the crosshair. Lock-on changes the shape (brackets and center dot) and the brightness. */
export interface CrosshairLook {
  shape: "ring" | "brackets";
  /** Stroke alpha, 0 to 1. */
  alpha: number;
  lineWidth: number;
  centerDot: boolean;
}
export const CROSSHAIR_LOOK: Readonly<Record<"normal" | "locked", CrosshairLook>> = {
  normal: { shape: "ring", alpha: 0.7, lineWidth: 2, centerDot: false },
  locked: { shape: "brackets", alpha: 1, lineWidth: 3, centerDot: true },
};
export function crosshairLook(locked: boolean): CrosshairLook {
  return locked ? CROSSHAIR_LOOK.locked : CROSSHAIR_LOOK.normal;
}
/** Scale of the lock-on brackets. Fixed at 1 under reduced motion, a small pulse otherwise. */
export function lockPulse(nowMs: number, reducedMotion: boolean): number {
  if (reducedMotion || !Number.isFinite(nowMs)) return 1;
  return 1 + 0.12 * Math.sin(nowMs / 120);
}

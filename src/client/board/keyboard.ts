/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import type { Point } from "./projection.js";

/** Pixels the keyboard crosshair moves per key press. */
export const CURSOR_STEP_PX = 24;

/** Keys that fire a missile from the crosshair. */
export function isFireKey(key: string): boolean {
  return key === " " || key === "Enter";
}

/**
 * Crosshair position after a key press, kept inside the canvas. Returns undefined when the key
 * does not move the crosshair.
 */
export function moveCursor(cur: Point, key: string, w: number, h: number): Point | undefined {
  let dx = 0;
  let dy = 0;
  if (key === "ArrowLeft") dx = -CURSOR_STEP_PX;
  else if (key === "ArrowRight") dx = CURSOR_STEP_PX;
  else if (key === "ArrowUp") dy = -CURSOR_STEP_PX;
  else if (key === "ArrowDown") dy = CURSOR_STEP_PX;
  else return undefined;
  return {
    x: Math.min(w, Math.max(0, cur.x + dx)),
    y: Math.min(h, Math.max(0, cur.y + dy)),
  };
}

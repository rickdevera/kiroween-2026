/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { CLEAR_PX, EDGE_PX } from "../settings/info.js";
import type { Box } from "../settings/info.js";
/**
 * Whacked! panel placement (R12.6, R8.29). Pure, so it is tested without a DOM.
 *
 * The panel sits at the left edge (`EDGE_PX`), vertically centered between the HUD and the
 * legend, `CLEAR_PX` away from both. A top element (the title column, the top-right buttons)
 * that reaches over the panel's column pushes the top of that space down, so the panel stays
 * clear of it too. When the space is too short the panel is hidden.
 */
/**
 * Top of the panel in CSS pixels, or null when it does not fit. `legend` null (not shown) means
 * the space runs to the bottom edge margin. A missing box takes no room.
 */
export function fallenTop(
  viewportHeight: number,
  panel: { width: number; height: number },
  hud: Box | null,
  legend: Box | null,
  above: readonly (Box | null)[],
): number | null {
  const columnRight = EDGE_PX + panel.width + CLEAR_PX;
  let upper = hud ? hud.bottom : EDGE_PX - CLEAR_PX;
  for (const b of above) if (b && b.left < columnRight) upper = Math.max(upper, b.bottom);
  const lower = legend ? legend.top : viewportHeight - EDGE_PX + CLEAR_PX;
  const room = lower - upper - 2 * CLEAR_PX;
  if (room < panel.height) return null;
  return upper + (lower - upper - panel.height) / 2;
}
/** The smallest box holding both, or the one shown, or null when neither is. */
export function unionBox(a: Box | null, b: Box | null): Box | null {
  if (!a) return b;
  if (!b) return a;
  return {
    left: Math.min(a.left, b.left),
    right: Math.max(a.right, b.right),
    top: Math.min(a.top, b.top),
    bottom: Math.max(a.bottom, b.bottom),
  };
}

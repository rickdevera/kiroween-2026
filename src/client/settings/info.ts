/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
/**
 * Title and instructions popover rules (R8.26-R8.30). Pure, so they can be tested without a DOM.
 * The text is fixed copy: nothing here reads a domain, an event or a counter (R8.30).
 */
import type { PanelAction } from "./dialog.js";

/** The board title (R8.26). */
export const TITLE_TEXT = "ZWACS · Threat Level Dashboard";
/** The popover text (R8.26), as read aloud. index.html marks the three keys up as <kbd>. */
export const INFO_TEXT =
  "Zombies are DNS queries your Pi-hole blocked. Click one to fire at it. " +
  "Arrows move the crosshair, Space or Enter fires. i insights, s settings, h Halloween.";

/** Where a pointerdown landed, as far as the popover cares. */
export type PointerPlace = "popover" | "info-button" | "elsewhere";
/**
 * A pointerdown outside the popover and the (i) button closes an open popover without moving
 * focus (R8.27). The (i) button's own click toggles it. The event is never stopped, so a click
 * on the map still fires (R5.1).
 */
export function outsidePointerAction(infoOpen: boolean, place: PointerPlace): PanelAction | null {
  return infoOpen && place === "elsewhere" ? "close-info" : null;
}

/** A screen box in CSS pixels. */
export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
/** Edge margin used by the corner elements (`left: 12px`, `top: 12px`). */
export const EDGE_PX = 12;
/** Space kept between the centered elements and the corner elements. */
export const CLEAR_PX = 8;
/**
 * Top of the centered title row (R8.29). The title sits in the top row, centered, when that
 * keeps it `CLEAR_PX` away from the HUD and the top-right buttons; otherwise it drops below
 * both, so at any width it never overlaps them. A missing box (not shown) takes no room.
 */
export function titleTop(
  viewportWidth: number,
  titleWidth: number,
  hud: Box | null,
  topbar: Box | null,
): number {
  const left = (viewportWidth - titleWidth) / 2;
  const right = left + titleWidth;
  const hitsHud = hud !== null && hud.right + CLEAR_PX > left;
  const hitsBar = topbar !== null && topbar.left - CLEAR_PX < right;
  if (!hitsHud && !hitsBar) return EDGE_PX;
  return Math.max(hud?.bottom ?? 0, topbar?.bottom ?? 0, EDGE_PX - CLEAR_PX) + CLEAR_PX;
}
/**
 * Widest the centered title may be: the viewport less the edge margins. Wider text wraps.
 */
export function titleMaxWidth(viewportWidth: number): number {
  return Math.max(0, viewportWidth - 2 * EDGE_PX);
}
/**
 * Widest the bottom-center popover may be (R8.29). Centered within this width, it stays
 * `CLEAR_PX` to the right of the Whacked! panel and legend (their union box) when shown
 * (`corner` not null), and inside the edge margins otherwise.
 */
export function popoverMaxWidth(viewportWidth: number, corner: Box | null): number {
  const reserve = corner === null ? EDGE_PX : Math.max(EDGE_PX, corner.right + CLEAR_PX);
  return Math.max(0, viewportWidth - 2 * reserve);
}

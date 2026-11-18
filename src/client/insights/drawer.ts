/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */

/** Drawer state (R7.4). Pure, so the rules can be tested without a DOM. */
export interface DrawerState {
  open: boolean;
}

export type DrawerAction = "toggle" | "escape" | "hud" | "close";

export const DRAWER_TOGGLE_KEY = "i";

/** True for the plain toggle key. Ignores modified presses so browser shortcuts keep working. */
export function isDrawerToggleKey(
  key: string,
  mods: { ctrl?: boolean; meta?: boolean; alt?: boolean } = {},
): boolean {
  return key.toLowerCase() === DRAWER_TOGGLE_KEY && !mods.ctrl && !mods.meta && !mods.alt;
}

/**
 * Next drawer state. toggle flips it. escape and close shut it. hud (the corner HUD
 * button) opens it and never closes it. A zombie click does not touch the drawer (R7.3).
 */
export function nextDrawer(state: DrawerState, action: DrawerAction): DrawerState {
  switch (action) {
    case "toggle":
      return { open: !state.open };
    case "escape":
    case "close":
      return { open: false };
    case "hud":
      return { open: true };
  }
}

/** Whether the drawer may animate. Reduced motion means no transition and no animation (R8.5). */
export function drawerMotion(reducedMotion: boolean): "none" | "slide" {
  return reducedMotion ? "none" : "slide";
}

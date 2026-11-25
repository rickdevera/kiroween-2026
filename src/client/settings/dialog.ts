/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
/**
 * Settings dialog rules (R8.18-R8.23). Pure, so they can be tested without a DOM. main.ts does
 * the DOM work: showing the dialog, moving focus, and calling these to decide what a key does.
 */
export const SETTINGS_KEY = "s";
/** Which overlay is open. At most one of the dialog and the drawer (R8.21). */
export interface Panels {
  dialog: boolean;
  drawer: boolean;
}
export type PanelAction =
  | "open-dialog"
  | "close-dialog"
  | "toggle-dialog"
  | "open-drawer"
  | "close-drawer"
  | "toggle-drawer";
/** Next overlay state. Opening one closes the other (R8.21). */
export function nextPanels(state: Panels, action: PanelAction): Panels {
  switch (action) {
    case "open-dialog":
      return { dialog: true, drawer: false };
    case "close-dialog":
      return { dialog: false, drawer: state.drawer };
    case "toggle-dialog":
      return state.dialog
        ? { dialog: false, drawer: state.drawer }
        : { dialog: true, drawer: false };
    case "open-drawer":
      return { dialog: false, drawer: true };
    case "close-drawer":
      return { dialog: state.dialog, drawer: false };
    case "toggle-drawer":
      return state.drawer
        ? { dialog: state.dialog, drawer: false }
        : { dialog: false, drawer: true };
  }
}
export interface KeyMods {
  ctrl?: boolean;
  meta?: boolean;
  alt?: boolean;
}
/**
 * What a key press does while the dialog has focus (R8.19-R8.21).
 * - close: Esc and `s` close the dialog.
 * - ignore: `h` and `i` do nothing.
 * - control: every other key goes to the focused dialog control only. It never reaches the
 *   board, so arrows do not move the crosshair and Space or Enter do not fire (R8.20).
 */
export type DialogKeyRoute = "close" | "ignore" | "control";
export function dialogKeyRoute(key: string, mods: KeyMods = {}): DialogKeyRoute {
  if (key === "Escape") return "close";
  if (mods.ctrl || mods.meta || mods.alt) return "control";
  const k = key.toLowerCase();
  if (k === SETTINGS_KEY) return "close";
  if (k === "h" || k === "i") return "ignore";
  return "control";
}
/** True for the plain `s` key that opens the dialog when it is closed (R8.18). */
export function isSettingsKey(key: string, mods: KeyMods = {}): boolean {
  return key.toLowerCase() === SETTINGS_KEY && !mods.ctrl && !mods.meta && !mods.alt;
}
/**
 * Focus trap for Tab (R8.19). Given the index of the focused control among `count` focusable
 * controls (-1 when focus is on none of them), returns the index to focus next. Tab past the last
 * wraps to the first; Shift+Tab before the first wraps to the last. Returns -1 when count is 0.
 */
export function trapTab(index: number, count: number, shift: boolean): number {
  if (count <= 0) return -1;
  if (index < 0 || index >= count) return shift ? count - 1 : 0;
  return shift ? (index - 1 + count) % count : (index + 1) % count;
}

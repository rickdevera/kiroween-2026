/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import type { KeyMods } from "./dialog.js";
/**
 * Halloween mode flag (R9.7, R8.18, R8.21, R8.25). Pure, so it can be tested without a DOM.
 * Default on. The `halloween` URL parameter (`0` or `1`) overrides a stored value; a stored value
 * exists only when the user changed the setting.
 */
export const HALLOWEEN_DEFAULT = true;
export const HALLOWEEN_KEY = "h";
export const HALLOWEEN_PARAM = "halloween";
/** `halloween=1` gives true, `halloween=0` gives false, anything else (or absent) undefined. */
export function halloweenFromUrl(search: string): boolean | undefined {
  const v = new URLSearchParams(search).get(HALLOWEEN_PARAM);
  if (v === "1") return true;
  if (v === "0") return false;
  return undefined;
}
/** The flag at startup: URL parameter, else the stored choice, else the default (on). */
export function resolveHalloween(
  fromUrl: boolean | undefined,
  stored: boolean | undefined,
): boolean {
  return fromUrl ?? stored ?? HALLOWEEN_DEFAULT;
}
/**
 * True for the plain `h` key that toggles Halloween mode. The caller does not ask while the
 * settings dialog has focus; there `h` does nothing (R8.21).
 */
export function isHalloweenKey(key: string, mods: KeyMods = {}): boolean {
  return key.toLowerCase() === HALLOWEEN_KEY && !mods.ctrl && !mods.meta && !mods.alt;
}

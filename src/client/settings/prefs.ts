/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
/**
 * Reduced motion. A choice the user made in the page wins. With no choice, the operating system
 * preference (prefers-reduced-motion) decides.
 */
export function resolveReducedMotion(userChoice: boolean | undefined, osPrefers: boolean): boolean {
  return userChoice ?? osPrefers;
}

/** High contrast. A choice the user made in the page wins. With no choice, prefers-contrast decides. */
export function resolveHighContrast(userChoice: boolean | undefined, osPrefers: boolean): boolean {
  return userChoice ?? osPrefers;
}
/** Auto-defense on start. A stored choice wins; with none it starts off (R5.4, tech steering). */
export function resolveAutoDefense(stored: boolean | undefined): boolean {
  return stored ?? false;
}
/** Volume, kept in [0,1]. A value that is not a finite number leaves the current volume alone. */
export function clampVolume(value: number, current: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : current;
}

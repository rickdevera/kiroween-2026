/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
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
/** Volume, kept in [0,1]. A value that is not a finite number leaves the current volume alone. */
export function clampVolume(value: number, current: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : current;
}

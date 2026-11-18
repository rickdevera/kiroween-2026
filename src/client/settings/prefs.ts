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

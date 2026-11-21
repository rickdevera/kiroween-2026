/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Scanline constants, in one place (R9.3-R9.5, design.md Scanlines). This file sits at the client
 * root so the audio module and the board both read it without importing from each other.
 */
/** Seconds for one hum swell (R8.13) and one sweep of the rolling bar (R9.4). Shared so they cannot drift. */
export const HUM_CYCLE_SECONDS = 20;
/** Canvas pixels from one scanline to the next. */
export const SCANLINE_SPACING_PX = 3;
/** Opacity of the dark scanlines at rest. High contrast (R9.3). */
export const SCANLINE_OPACITY = 0.28;
/** Extra line opacity at the peak of a full-strength surge (darker lines). */
export const SURGE_LINE_BOOST = 0.22;
/** Height of the rolling bar as a share of the map height. */
export const BAR_HEIGHT_SHARE = 0.12;
/** Opacity of the rolling bar at rest, and the extra at the peak of a full-strength surge (brighter bar). */
export const BAR_OPACITY = 0.05;
export const SURGE_BAR_BOOST = 0.12;
/** How long a surge lasts, in ms (about 100 ms). */
export const SURGE_MS = 100;
/** How long the brightness blip lasts, in ms: one to two frames at 60 Hz. */
export const BLIP_MS = 32;
/** Opacity of a full-strength blip. */
export const BLIP_OPACITY = 0.1;
/** Least time between two flickers, in ms. A flicker inside this gap is dropped. */
export const FLICKER_MIN_GAP_MS = 250;
/** Flicker strength for a user hit, and the lighter strength for an auto hit or auto-detonation. */
export const HIT_FLICKER_STRENGTH = 1;
export const AUTO_FLICKER_STRENGTH = 0.45;

/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
/**
 * Defense constants, in one place. Band edges are fractions of the flight path, measured from
 * the origin (0) to the house (1). Both edges are below 1, so a zombie always detonates
 * before the house.
 */
export const PERIMETER_BAND_MIN = 0.6;
export const PERIMETER_BAND_MAX = 0.9;
/** Explosion animation length in milliseconds. */
export const EXPLOSION_DURATION_MS = 500;
/** Flight time for a blocked zombie, origin to house, in milliseconds. */
export const BLOCKED_FLIGHT_MS = 3500;

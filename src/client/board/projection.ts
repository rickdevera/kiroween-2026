/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import type { LatLon } from "./types.js";

/** Default house location. One named constant; no settings UI. */
export const HOUSE_LOCATION: LatLon = { lat: 39.8, lon: -98.6 };

export interface Point {
  x: number;
  y: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/**
 * Equirectangular projection of lat/lon onto a width x height canvas.
 * Out-of-range input is clamped, and non-finite input maps to the center.
 */
export function project(lat: number, lon: number, width: number, height: number): Point {
  const la = Number.isFinite(lat) ? clamp(lat, -90, 90) : 0;
  const lo = Number.isFinite(lon) ? clamp(lon, -180, 180) : 0;
  return {
    x: ((lo + 180) / 360) * width,
    y: ((90 - la) / 180) * height,
  };
}

/** Point on a quadratic arc from a to b at t in [0,1]; the arc bulges upward by lift pixels. */
export function arcPoint(a: Point, b: Point, t: number, lift: number): Point {
  const u = clamp(t, 0, 1);
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2 - lift;
  const m = 1 - u;
  return {
    x: m * m * a.x + 2 * m * u * cx + u * u * b.x,
    y: m * m * a.y + 2 * m * u * cy + u * u * b.y,
  };
}

/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/** World map aspect ratio (width / height). The projection is equirectangular, so 2:1. */
export const MAP_ASPECT = 2;

/** Size and offset of the map element inside the viewport, in CSS pixels. */
export interface Fit {
  width: number;
  height: number;
  left: number;
  top: number;
}

/**
 * Crop-to-cover fit (R4.1): the smallest 2:1 box that covers the viewport, centered on it. Shapes
 * stay true. The overflow on the long axis falls off both edges equally. Bad input gives a 1x1
 * box so later divisions stay safe.
 */
export function coverFit(vw: number, vh: number, aspect = MAP_ASPECT): Fit {
  if (!(vw > 0) || !(vh > 0) || !(aspect > 0) || !Number.isFinite(vw + vh + aspect)) {
    return { width: 1, height: 1, left: 0, top: 0 };
  }
  const width = vw / vh > aspect ? vw : vh * aspect;
  const height = width / aspect;
  return { width, height, left: (vw - width) / 2, top: (vh - height) / 2 };
}

/**
 * Map a viewport point to a canvas backing-store point, given the canvas box on screen. Works on
 * a bounding rect, so it stays correct whatever the fit or scroll state.
 */
export function toCanvasPoint(
  clientX: number,
  clientY: number,
  box: Fit,
  canvasW: number,
  canvasH: number,
): { x: number; y: number } {
  return {
    x: ((clientX - box.left) * canvasW) / box.width,
    y: ((clientY - box.top) * canvasH) / box.height,
  };
}

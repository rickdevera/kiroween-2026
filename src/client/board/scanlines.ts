/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import {
  AUTO_FLICKER_STRENGTH,
  BAR_HEIGHT_SHARE,
  BAR_OPACITY,
  BLIP_MS,
  BLIP_OPACITY,
  FLICKER_MIN_GAP_MS,
  HIT_FLICKER_STRENGTH,
  HUM_CYCLE_SECONDS,
  SCANLINE_OPACITY,
  SCANLINE_SPACING_PX,
  SURGE_BAR_BOOST,
  SURGE_LINE_BOOST,
  SURGE_MS,
} from "../scanlineConfig.js";
import { PHOSPHOR } from "./draw.js";
/** What set off a flicker: a user hit, or an auto hit or auto-detonation (R9.5). */
export type FlickerKind = "hit" | "auto";
/**
 * Scanline state for the board. The rolling bar follows the hum by the shared cycle and a shared
 * start (R9.4); nothing here reads the audio.
 */
export interface ScanlineState {
  /** True once the hum has started. Before that, only the static lines show. */
  barStarted: boolean;
  /** Milliseconds the bar has run while the hum was playing. Frozen while the hum is off. */
  barElapsedMs: number;
  /** Time of the last accepted flicker, in ms. */
  flickerAt: number;
  /** Strength of the last accepted flicker. */
  flickerStrength: number;
}
export function createScanlines(): ScanlineState {
  return { barStarted: false, barElapsedMs: 0, flickerAt: -Infinity, flickerStrength: 0 };
}
/** Advance the bar by one frame. It runs only while the hum plays, and pauses while it is off. */
export function stepBar(s: ScanlineState, dtMs: number, humPlaying: boolean): void {
  if (!humPlaying) return;
  s.barStarted = true;
  s.barElapsedMs += Math.max(0, dtMs);
}
/** Bar position as a share of one sweep, in [0, 1). The sweep time is HUM_CYCLE_SECONDS. */
export function barPhase(s: ScanlineState): number {
  const cycle = HUM_CYCLE_SECONDS * 1000;
  return (s.barElapsedMs % cycle) / cycle;
}
/**
 * Ask for a flicker. Accepted at most once per FLICKER_MIN_GAP_MS. A user hit is full strength;
 * an auto hit or auto-detonation is lighter. Mute and the auto-detonation sound option play no part.
 */
export function triggerFlicker(s: ScanlineState, nowMs: number, kind: FlickerKind): boolean {
  if (nowMs - s.flickerAt < FLICKER_MIN_GAP_MS) return false;
  s.flickerAt = nowMs;
  s.flickerStrength = kind === "hit" ? HIT_FLICKER_STRENGTH : AUTO_FLICKER_STRENGTH;
  return true;
}
/** What to draw this frame. A null bar means no bar. */
export interface ScanlineLook {
  lineAlpha: number;
  bar: { phase: number; alpha: number } | null;
  blipAlpha: number;
}
/**
 * The look for one frame. With reduced motion on, static lines only: no bar, surge or blip (R9.6).
 */
export function scanlineLook(
  s: ScanlineState,
  nowMs: number,
  reducedMotion: boolean,
): ScanlineLook {
  if (reducedMotion) return { lineAlpha: SCANLINE_OPACITY, bar: null, blipAlpha: 0 };
  const since = nowMs - s.flickerAt;
  const surge = since >= 0 && since < SURGE_MS ? s.flickerStrength * (1 - since / SURGE_MS) : 0;
  const blip = since >= 0 && since < BLIP_MS ? s.flickerStrength : 0;
  return {
    lineAlpha: SCANLINE_OPACITY + SURGE_LINE_BOOST * surge,
    bar: s.barStarted ? { phase: barPhase(s), alpha: BAR_OPACITY + SURGE_BAR_BOOST * surge } : null,
    blipAlpha: BLIP_OPACITY * blip,
  };
}
/** One tile of the repeating line gradient: clear at the top, dark at the bottom row. */
export function makeScanlinePattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (typeof document === "undefined") return null;
  const tile = document.createElement("canvas");
  tile.width = 1;
  tile.height = SCANLINE_SPACING_PX;
  const t = tile.getContext("2d");
  if (!t) return null;
  const g = t.createLinearGradient(0, 0, 0, SCANLINE_SPACING_PX);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(0.6, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,1)");
  t.fillStyle = g;
  t.fillRect(0, 0, 1, SCANLINE_SPACING_PX);
  return ctx.createPattern(tile, "repeat");
}
/**
 * Draw the scanline overlay over the map layer. The board calls this after the map, zombies and
 * missiles and before the crosshair and HUD, so it sits below them (R9.3). It is canvas paint,
 * so it takes no pointer input.
 */
export function drawScanlines(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  look: ScanlineLook,
  pattern: CanvasPattern | null,
): void {
  ctx.save();
  if (look.blipAlpha > 0) {
    ctx.globalAlpha = look.blipAlpha;
    ctx.fillStyle = PHOSPHOR;
    ctx.fillRect(0, 0, w, h);
  }
  if (look.bar) {
    const bh = h * BAR_HEIGHT_SHARE;
    const y = look.bar.phase * (h + bh) - bh;
    const g = ctx.createLinearGradient(0, y, 0, y + bh);
    g.addColorStop(0, "rgba(157,255,180,0)");
    g.addColorStop(0.5, "rgba(157,255,180,1)");
    g.addColorStop(1, "rgba(157,255,180,0)");
    ctx.globalAlpha = look.bar.alpha;
    ctx.fillStyle = g;
    ctx.fillRect(0, y, w, bh);
  }
  if (pattern) {
    ctx.globalAlpha = Math.min(1, look.lineAlpha);
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

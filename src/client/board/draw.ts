/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import { zombiePosition } from "./defense.js";
import { EXPLOSION_DURATION_MS } from "./defenseConfig.js";
import { arcPoint, project, HOUSE_LOCATION } from "./projection.js";
import { crosshairLook, lockPulse } from "./crosshair.js";
import type { FaceImage } from "../faces/faces.js";
import type { Point } from "./projection.js";
import type { FlyingObject, Missile } from "./types.js";

type Ring = number[][];
/**
 * Arc styles. Allowed arcs are thin, dim and pale white. Zombie trails are thicker, brighter and
 * green. Width and alpha differ as well as color, so color is never the only cue.
 */
export const ALLOWED_ARC_STYLE = { color: "rgba(236,242,248,", alpha: 0.2, width: 0.75 } as const;
export const ZOMBIE_TRAIL_STYLE = { color: "rgba(126,255,87,", alpha: 0.75, width: 2.5 } as const;
/**
 * Phosphor text and marker color. Pale white (ALLOWED_ARC_STYLE) is kept for allowed traffic only,
 * so the board's own marks use this green instead.
 */
export const PHOSPHOR = "#9dffb4";
/** Height in pixels a face image is drawn at. The hitbox does not read this. */
export const FACE_HEIGHT_PX = 30;
/** High-contrast arc styles: allowed arcs are brighter and the trails are fully opaque. */
export const ALLOWED_ARC_STYLE_HC = {
  color: "rgba(255,255,255,",
  alpha: 0.7,
  width: 1.25,
} as const;
export const ZOMBIE_TRAIL_STYLE_HC = { color: "rgba(160,255,120,", alpha: 1, width: 3 } as const;

/** Arc styles for the current contrast setting. */
export function arcStyles(highContrast: boolean): {
  allowed: { color: string; alpha: number; width: number };
  zombie: { color: string; alpha: number; width: number };
} {
  return highContrast
    ? { allowed: ALLOWED_ARC_STYLE_HC, zombie: ZOMBIE_TRAIL_STYLE_HC }
    : { allowed: ALLOWED_ARC_STYLE, zombie: ZOMBIE_TRAIL_STYLE };
}

const rgba = (st: { color: string; alpha: number }): string => st.color + st.alpha + ")";

/** Extract polygon rings (lon/lat) from a land TopoJSON topology. */
export function landRings(topology: Topology): Ring[] {
  const land = topology.objects["land"] as GeometryCollection | undefined;
  if (!land) return [];
  const fc = feature(topology, land);
  const rings: Ring[] = [];
  for (const f of fc.features) {
    const g = f.geometry;
    if (g.type === "Polygon") rings.push(...g.coordinates);
    else if (g.type === "MultiPolygon") for (const p of g.coordinates) rings.push(...p);
  }
  return rings;
}

/** Render the basemap once to an offscreen canvas. */
export function renderBasemap(rings: Ring[], width: number, height: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  ctx.fillStyle = "#06120c";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#0f3a24";
  ctx.lineWidth = 1;
  for (let lon = -180; lon <= 180; lon += 30) {
    const p = project(0, lon, width, height);
    ctx.beginPath();
    ctx.moveTo(p.x, 0);
    ctx.lineTo(p.x, height);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const p = project(lat, 0, width, height);
    ctx.beginPath();
    ctx.moveTo(0, p.y);
    ctx.lineTo(width, p.y);
    ctx.stroke();
  }
  ctx.fillStyle = "#0c2a1b";
  ctx.strokeStyle = "#2f8f5b";
  for (const ring of rings) {
    ctx.beginPath();
    ring.forEach((pt, i) => {
      const p = project(pt[1] ?? 0, pt[0] ?? 0, width, height);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  return c;
}

export function drawHouse(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const p = project(HOUSE_LOCATION.lat, HOUSE_LOCATION.lon, w, h);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = PHOSPHOR;
  ctx.strokeStyle = "#4dff88";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.lineTo(0, -9);
  ctx.lineTo(9, 0);
  ctx.lineTo(9, 9);
  ctx.lineTo(-9, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#06120c";
  ctx.fillRect(-2, 3, 4, 6);
  ctx.restore();
}

/** Cartoon zombie head: green face, mismatched eyes, stitched mouth. */
export function drawZombie(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#7ed957";
  ctx.strokeStyle = "#1d4d1a";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#d9f7a0";
  ctx.beginPath();
  ctx.arc(-r * 0.4, -r * 0.2, r * 0.25, 0, Math.PI * 2);
  ctx.arc(r * 0.4, -r * 0.2, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1d4d1a";
  ctx.fillRect(-r * 0.43, -r * 0.24, r * 0.1, r * 0.1);
  ctx.fillRect(r * 0.37, -r * 0.22, r * 0.07, r * 0.07);
  ctx.beginPath();
  ctx.moveTo(-r * 0.5, r * 0.4);
  ctx.lineTo(r * 0.5, r * 0.4);
  ctx.stroke();
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * r * 0.2, r * 0.3);
    ctx.lineTo(i * r * 0.2, r * 0.5);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw a face image centered on (x, y), keeping its aspect ratio. */
export function drawFace(
  ctx: CanvasRenderingContext2D,
  img: FaceImage,
  x: number,
  y: number,
): void {
  const aspect = img.height > 0 ? img.width / img.height : 1;
  const h = FACE_HEIGHT_PX;
  ctx.drawImage(img, x - (h * aspect) / 2, y - h / 2, h * aspect, h);
}
/**
 * Crosshair (R5.6). Normal: a ring with four ticks. Locked on a zombie: corner brackets and a
 * center dot, drawn brighter and heavier, so the change shows without color. Static under reduced
 * motion; otherwise the brackets pulse slightly.
 */
export function drawCrosshair(
  ctx: CanvasRenderingContext2D,
  p: Point,
  locked = false,
  reducedMotion = false,
  nowMs = 0,
): void {
  const look = crosshairLook(locked);
  ctx.save();
  ctx.globalAlpha = look.alpha;
  ctx.strokeStyle = PHOSPHOR;
  ctx.fillStyle = PHOSPHOR;
  ctx.lineWidth = look.lineWidth;
  ctx.beginPath();
  if (look.shape === "brackets") {
    const r = 16 * lockPulse(nowMs, reducedMotion);
    const l = 8;
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      ctx.moveTo(p.x + sx * r, p.y + sy * (r - l));
      ctx.lineTo(p.x + sx * r, p.y + sy * r);
      ctx.lineTo(p.x + sx * (r - l), p.y + sy * r);
    }
  } else {
    ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
    ctx.moveTo(p.x - 20, p.y);
    ctx.lineTo(p.x - 6, p.y);
    ctx.moveTo(p.x + 6, p.y);
    ctx.lineTo(p.x + 20, p.y);
    ctx.moveTo(p.x, p.y - 20);
    ctx.lineTo(p.x, p.y - 6);
    ctx.moveTo(p.x, p.y + 6);
    ctx.lineTo(p.x, p.y + 20);
  }
  ctx.stroke();
  if (look.centerDot) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
/**
 * Explosion at (x, y). progress runs 0 to 1. Normal motion: an expanding ring and burst that fade
 * out. Reduced motion: a fixed-size flash that only fades, with no growth.
 */
export function drawExplosion(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  progress: number,
  reducedMotion: boolean,
): void {
  const p = Math.min(1, Math.max(0, progress));
  const alpha = 1 - p;
  ctx.save();
  if (reducedMotion) {
    ctx.fillStyle = "rgba(255,240,170," + alpha * 0.8 + ")";
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const r = 6 + p * 22;
    ctx.strokeStyle = "rgba(255,200,80," + alpha + ")";
    ctx.lineWidth = 3 * alpha + 0.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,240,170," + alpha * 0.7 + ")";
    ctx.beginPath();
    ctx.arc(x, y, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(126,255,87," + alpha + ")";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6);
      ctx.lineTo(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3);
      ctx.stroke();
    }
  }
  ctx.restore();
}
export function drawObject(
  ctx: CanvasRenderingContext2D,
  o: FlyingObject,
  w: number,
  h: number,
  reducedMotion = false,
  face?: FaceImage,
  highContrast = false,
  halloween = false,
): void {
  const styles = arcStyles(highContrast);
  const house = project(HOUSE_LOCATION.lat, HOUSE_LOCATION.lon, w, h);
  const origin = project(o.origin.lat, o.origin.lon, w, h);
  const t = Math.min(1, o.elapsed / o.duration);
  const dist = Math.hypot(house.x - origin.x, house.y - origin.y);
  const lift = dist * 0.25;
  if (o.status === "blocked") {
    const head = zombiePosition(o, w, h);
    if (o.state !== "inbound") {
      drawExplosion(ctx, head.x, head.y, o.explosionMs / EXPLOSION_DURATION_MS, reducedMotion);
      return;
    }
    ctx.strokeStyle = rgba(styles.zombie);
    ctx.lineWidth = styles.zombie.width;
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const p = arcPoint(origin, house, (t * i) / 12, lift);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    // Default face (the drawn cartoon head) when there is no loaded image for this face.
    if (face) drawFace(ctx, face, head.x, head.y);
    else drawZombie(ctx, head.x, head.y, 7);
  } else if (halloween) {
    // Halloween mode (R4.3): a pumpkin bucket travels outward on the same path, in place of the arc.
    const p = arcPoint(house, origin, t, lift);
    drawPumpkinBucket(ctx, p.x, p.y, highContrast);
  } else {
    ctx.strokeStyle = rgba(styles.allowed);
    ctx.lineWidth = styles.allowed.width;
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) {
      const p = arcPoint(house, origin, (t * i) / 16, lift);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
}

/**
 * Pumpkin bucket for an allowed query in Halloween mode (R4.3). Smaller and dimmer than a zombie
 * and a different shape: a squat body with a flat rim and a handle, where a zombie is a face of
 * FACE_HEIGHT_PX or a round head. A bucket only; nothing else is drawn with it.
 */
export const PUMPKIN_BUCKET_STYLE = { radius: 4.5, alpha: 0.55, alphaHc: 0.85 } as const;
export function drawPumpkinBucket(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  highContrast = false,
): void {
  const r = PUMPKIN_BUCKET_STYLE.radius;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = highContrast ? PUMPKIN_BUCKET_STYLE.alphaHc : PUMPKIN_BUCKET_STYLE.alpha;
  // Handle.
  ctx.strokeStyle = "#c9b48a";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, -r * 0.6, r * 0.9, Math.PI, 0);
  ctx.stroke();
  // Body.
  ctx.fillStyle = "#e07a1f";
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.1, r * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Flat rim.
  ctx.fillStyle = "#3a2410";
  ctx.fillRect(-r * 0.8, -r * 0.75, r * 1.6, r * 0.3);
  // Two small eyes.
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, -r * 0.05);
  ctx.lineTo(-r * 0.2, -r * 0.05);
  ctx.lineTo(-r * 0.375, -r * 0.35);
  ctx.moveTo(r * 0.2, -r * 0.05);
  ctx.lineTo(r * 0.55, -r * 0.05);
  ctx.lineTo(r * 0.375, -r * 0.35);
  ctx.fill();
  ctx.restore();
}
/** Candy corn size in canvas pixels. Drawing only: the hitbox does not read it (R5.8). */
export const CANDY_CORN_LENGTH_PX = 12;
export const CANDY_CORN_HALF_BASE_PX = 4.5;
export const CANDY_CORN_COLORS = {
  tip: "#fffaf0",
  middle: "#ff8c1a",
  base: "#ffd23f",
} as const;
export interface CandyCornBand {
  color: string;
  points: Point[];
}
/**
 * Candy corn in local coordinates, heading along +x with the tip at (0, 0) and the base at
 * x = -length: three bands of equal length, base (yellow), middle (orange), tip (white) (R5.8).
 */
export function candyCornBands(
  length: number = CANDY_CORN_LENGTH_PX,
  halfBase: number = CANDY_CORN_HALF_BASE_PX,
): CandyCornBand[] {
  const half = (x: number): number => (halfBase * -x) / length;
  const band = (x0: number, x1: number, color: string): CandyCornBand => ({
    color,
    points: [
      { x: x0, y: -half(x0) },
      { x: x1, y: -half(x1) },
      { x: x1, y: half(x1) },
      { x: x0, y: half(x0) },
    ],
  });
  const a = -length;
  const b = -length * (2 / 3);
  const c = -length / 3;
  return [
    band(a, b, CANDY_CORN_COLORS.base),
    band(b, c, CANDY_CORN_COLORS.middle),
    band(c, 0, CANDY_CORN_COLORS.tip),
  ];
}
/** Direction of flight of a missile, in radians, for rotating the candy corn. */
export function missileHeading(m: Missile): number {
  return Math.atan2(m.y1 - m.y0, m.x1 - m.x0);
}
/** Candy corn with its tip at (x, y), rotated to the heading. */
export function drawCandyCorn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  heading: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  for (const b of candyCornBands()) {
    ctx.fillStyle = b.color;
    ctx.beginPath();
    b.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
/** Where a missile is drawn: the point it has reached along its path. */
export function missileHead(m: Missile): Point {
  const t = Math.min(1, m.elapsed / m.duration);
  return { x: m.x0 + (m.x1 - m.x0) * t, y: m.y0 + (m.y1 - m.y0) * t };
}
/**
 * Missile: a short bright streak from the house toward its target. In Halloween mode, candy corn
 * at the same point, rotated to its heading (R5.8). Either way the flight is unchanged.
 */
export function drawMissile(ctx: CanvasRenderingContext2D, m: Missile, halloween = false): void {
  const t = Math.min(1, m.elapsed / m.duration);
  const { x, y } = missileHead(m);
  if (halloween) {
    drawCandyCorn(ctx, x, y, missileHeading(m));
    return;
  }
  const tx = m.x0 + (m.x1 - m.x0) * Math.max(0, t - 0.12);
  const ty = m.y0 + (m.y1 - m.y0) * Math.max(0, t - 0.12);
  ctx.save();
  ctx.strokeStyle = PHOSPHOR;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.restore();
}

/** Status readout from origin (the visible top-left of the map), on a dark backing so it stays legible over the map. */
export function drawHud(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  highContrast = false,
  origin: { x: number; y: number } = { x: 0, y: 0 },
): void {
  ctx.save();
  ctx.translate(origin.x, origin.y);
  ctx.fillStyle = highContrast ? "rgb(0,0,0)" : "rgba(2,8,5,0.75)";
  ctx.fillRect(12, 12, 360, 16 + lines.length * 18);
  ctx.fillStyle = PHOSPHOR;
  ctx.font = "bold 14px monospace";
  ctx.textAlign = "left";
  lines.forEach((line, i) => ctx.fillText(line, 20, 32 + i * 18));
  ctx.restore();
}

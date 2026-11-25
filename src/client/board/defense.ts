/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { arcPoint, HOUSE_LOCATION, project } from "./projection.js";
import type { Point } from "./projection.js";
import { destruction } from "./queue.js";
import type { BoardState, FlyingObject, Missile } from "./types.js";

/**
 * Fixed hit radius in canvas pixels. The only hitbox size. It does not depend on how a
 * zombie is drawn: nothing in this module reads sprite, face, or draw size.
 */
export const HITBOX_RADIUS_PX = 18;
/** Missile flight time in milliseconds. */
export const MISSILE_DURATION_MS = 450;
/** Most missiles in flight at once. Extra clicks are ignored. */
export const MAX_MISSILES = 12;
/** Auto-defense fires at most once per this many milliseconds. */
export const AUTO_INTERVAL_MS = 700;

/** Where an inbound zombie is on the canvas. Pure function of the object and canvas size. */
export function zombiePosition(o: FlyingObject, w: number, h: number): Point {
  const house = project(HOUSE_LOCATION.lat, HOUSE_LOCATION.lon, w, h);
  const origin = project(o.origin.lat, o.origin.lon, w, h);
  const t = Math.min(1, o.elapsed / o.duration);
  const lift = Math.hypot(house.x - origin.x, house.y - origin.y) * 0.25;
  return arcPoint(origin, house, t, lift);
}

/**
 * Index of the candidate closest to target and within HITBOX_RADIUS_PX, or -1.
 * Only positions are read. Ties go to the earlier index.
 */
export function findHit(target: Point, candidates: readonly Point[]): number {
  let best = -1;
  let bestD = Infinity;
  candidates.forEach((c, i) => {
    const d = Math.hypot(c.x - target.x, c.y - target.y);
    if (d <= HITBOX_RADIUS_PX && d < bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}

/** Fire a missile from the house at a canvas point. Returns false when too many are in flight. */
export function fireMissile(
  state: BoardState,
  target: Point,
  w: number,
  h: number,
  targetId?: string,
): boolean {
  if (state.missiles.length >= MAX_MISSILES) return false;
  if (!Number.isFinite(target.x) || !Number.isFinite(target.y)) return false;
  const house = project(HOUSE_LOCATION.lat, HOUSE_LOCATION.lon, w, h);
  const m: Missile = {
    x0: house.x,
    y0: house.y,
    x1: target.x,
    y1: target.y,
    elapsed: 0,
    duration: MISSILE_DURATION_MS,
  };
  if (targetId !== undefined) m.targetId = targetId;
  state.missiles.push(m);
  return true;
}

function isInbound(o: FlyingObject): boolean {
  return o.status === "blocked" && o.state === "inbound";
}
/**
 * Detonate early the inbound zombie under the target of a missile, if any. The zombie becomes
 * "shot" and explodes where it is. Only user fire adds to the game score. Nothing here touches
 * Pi-hole statistics.
 */
function resolveArrival(state: BoardState, m: Missile, w: number, h: number): void {
  const target = { x: m.x1, y: m.y1 };
  const zombies = state.active.filter(isInbound);
  const i = findHit(
    target,
    zombies.map((z) => zombiePosition(z, w, h)),
  );
  const hit = i >= 0 ? zombies[i] : undefined;
  if (!hit) return;
  hit.state = "shot";
  hit.explosionMs = 0;
  state.shot += 1;
  if (m.targetId === undefined) state.score += 1;
  state.destroyed.push(destruction(hit, m.targetId === undefined ? "user" : "auto"));
}

/** Auto-defense: aim at the zombie that will arrive soonest and is not already targeted. */
function autoFire(state: BoardState, w: number, h: number): void {
  const targeted = new Set(state.missiles.map((m) => m.targetId));
  let pick: FlyingObject | undefined;
  for (const z of state.active) {
    if (!isInbound(z) || targeted.has(z.id)) continue;
    if (z.elapsed + MISSILE_DURATION_MS >= z.detonateAt * z.duration) continue; // detonates first
    if (!pick || z.duration - z.elapsed < pick.duration - pick.elapsed) pick = z;
  }
  if (!pick) return;
  // Lead the target: aim where the zombie will be when the missile lands.
  const ahead: FlyingObject = { ...pick, elapsed: pick.elapsed + MISSILE_DURATION_MS };
  if (fireMissile(state, zombiePosition(ahead, w, h), w, h, pick.id)) state.autoElapsedMs = 0;
}

/** Advance missiles by dtMs, resolve arrivals, and run auto-defense when enabled. */
export function stepDefense(
  state: BoardState,
  dtMs: number,
  w: number,
  h: number,
  auto: boolean,
): void {
  const dt = Math.max(0, dtMs);
  for (const m of state.missiles) m.elapsed += dt;
  const landed = state.missiles.filter((m) => m.elapsed >= m.duration);
  state.missiles = state.missiles.filter((m) => m.elapsed < m.duration);
  for (const m of landed) resolveArrival(state, m, w, h);
  if (auto) {
    state.autoElapsedMs += dt;
    if (state.autoElapsedMs >= AUTO_INTERVAL_MS) autoFire(state, w, h);
  } else {
    state.autoElapsedMs = 0;
  }
}

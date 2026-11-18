/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import {
  BLOCKED_FLIGHT_MS,
  EXPLOSION_DURATION_MS,
  PERIMETER_BAND_MAX,
  PERIMETER_BAND_MIN,
} from "./defenseConfig.js";
import { VISIBLE_OBJECT_CAP } from "./horde.js";
import type { BoardConfig, BoardEvent, BoardState, FlyingObject } from "./types.js";

export const DEFAULT_CONFIG: BoardConfig = {
  cap: VISIBLE_OBJECT_CAP,
  queueMax: 200,
  blockedDurationMs: BLOCKED_FLIGHT_MS,
  allowedDurationMs: 2500,
  hordeDrainPerSec: 20,
};

export function createState(rand: () => number = Math.random): BoardState {
  return {
    active: [],
    missiles: [],
    score: 0,
    shot: 0,
    detonated: 0,
    rand,
    autoElapsedMs: 0,
    queue: [],
    horde: 0,
    finished: 0,
    pushed: 0,
  };
}

/** Pick the detonation point for a new zombie: a random fraction inside the perimeter band. */
function pickDetonation(rand: () => number): number {
  const r = Math.min(1, Math.max(0, rand()));
  const t = PERIMETER_BAND_MIN + r * (PERIMETER_BAND_MAX - PERIMETER_BAND_MIN);
  return Math.min(PERIMETER_BAND_MAX, Math.max(PERIMETER_BAND_MIN, t));
}
function spawn(ev: BoardEvent, cfg: BoardConfig, rand: () => number): FlyingObject {
  const o: FlyingObject = {
    id: ev.id,
    status: ev.status,
    origin: ev.origin,
    elapsed: 0,
    duration: ev.status === "blocked" ? cfg.blockedDurationMs : cfg.allowedDurationMs,
    state: "inbound",
    detonateAt: ev.status === "blocked" ? pickDetonation(rand) : 1,
    explosionMs: 0,
  };
  if (ev.domain !== undefined) o.domain = ev.domain;
  return o;
}

function fill(state: BoardState, cfg: BoardConfig): void {
  while (state.active.length < cfg.cap && state.queue.length > 0) {
    const ev = state.queue.shift();
    if (ev) state.active.push(spawn(ev, cfg, state.rand));
  }
}

/** Queue an event. Overflow beyond queueMax is aggregated into the horde (oldest first). */
export function enqueue(state: BoardState, ev: BoardEvent, cfg: BoardConfig): void {
  state.pushed += 1;
  state.queue.push(ev);
  const extra = state.queue.length - cfg.queueMax;
  if (extra > 0) {
    state.queue.splice(0, extra);
    state.horde += extra;
  }
  fill(state, cfg);
}

/**
 * Advance the simulation by dtMs. An inbound zombie flies until its detonation point, then
 * explodes. A shot zombie explodes in place. Finished objects leave, queued events take their place.
 */
export function step(state: BoardState, dtMs: number, cfg: BoardConfig): void {
  const dt = Math.max(0, dtMs);
  for (const o of state.active) {
    if (o.status === "allowed") {
      o.elapsed += dt;
    } else if (o.state === "inbound") {
      o.elapsed += dt;
      const point = o.detonateAt * o.duration;
      if (o.elapsed >= point) {
        o.elapsed = point;
        o.state = "detonated";
        state.detonated += 1;
      }
    } else {
      o.explosionMs += dt;
    }
  }
  const before = state.active.length;
  state.active = state.active.filter((o) =>
    o.status === "allowed"
      ? o.elapsed < o.duration
      : o.state === "inbound" || o.explosionMs < EXPLOSION_DURATION_MS,
  );
  state.finished += before - state.active.length;
  fill(state, cfg);
  if (state.horde > 0 && state.queue.length === 0) {
    const n = Math.min(state.horde, Math.max(1, Math.floor((cfg.hordeDrainPerSec * dt) / 1000)));
    state.horde -= n;
    state.finished += n;
  }
}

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
import { sampled } from "./horde.js";
import {
  ALLOWED_ARC_CAP,
  ALLOWED_SAMPLE_EVERY,
  ZOMBIE_CAP,
  ZOMBIE_SAMPLE_EVERY,
} from "../tuning.js";
import type {
  BoardConfig,
  BoardEvent,
  BoardState,
  DestroyCause,
  Destruction,
  FlyingObject,
} from "./types.js";

export const DEFAULT_CONFIG: BoardConfig = {
  zombieCap: ZOMBIE_CAP,
  allowedCap: ALLOWED_ARC_CAP,
  zombieSampleEvery: ZOMBIE_SAMPLE_EVERY,
  allowedSampleEvery: ALLOWED_SAMPLE_EVERY,
  blockedDurationMs: BLOCKED_FLIGHT_MS,
  allowedDurationMs: 2500,
};

export function createState(rand: () => number = Math.random): BoardState {
  return {
    active: [],
    missiles: [],
    score: 0,
    shot: 0,
    detonated: 0,
    destroyed: [],
    rand,
    autoElapsedMs: 0,
    queue: [],
    finished: 0,
    skipped: 0,
    pushed: 0,
    zombieOverflow: 0,
    allowedOverflow: 0,
    faceSeq: 0,
  };
}

/** The record of one destroyed zombie: its launch face and cause, never the domain (R12.1, R12.2). */
export function destruction(o: FlyingObject, cause: DestroyCause): Destruction {
  return o.faceIndex === undefined ? { cause } : { faceIndex: o.faceIndex, cause };
}
/** Pick the detonation point for a new zombie: a random fraction inside the perimeter band. */
function pickDetonation(rand: () => number): number {
  const r = Math.min(1, Math.max(0, rand()));
  const t = PERIMETER_BAND_MIN + r * (PERIMETER_BAND_MAX - PERIMETER_BAND_MIN);
  return Math.min(PERIMETER_BAND_MAX, Math.max(PERIMETER_BAND_MIN, t));
}
function spawn(ev: BoardEvent, state: BoardState, cfg: BoardConfig): FlyingObject {
  const o: FlyingObject = {
    id: ev.id,
    status: ev.status,
    origin: ev.origin,
    elapsed: 0,
    duration: ev.status === "blocked" ? cfg.blockedDurationMs : cfg.allowedDurationMs,
    state: "inbound",
    detonateAt: ev.status === "blocked" ? pickDetonation(state.rand) : 1,
    explosionMs: 0,
  };
  if (ev.domain !== undefined) o.domain = ev.domain;
  if (ev.status === "blocked") {
    o.faceIndex = state.faceSeq;
    state.faceSeq += 1;
  }
  return o;
}
function capFor(status: BoardEvent["status"], cfg: BoardConfig): number {
  return status === "blocked" ? cfg.zombieCap : cfg.allowedCap;
}
function activeOf(state: BoardState, status: BoardEvent["status"]): number {
  let n = 0;
  for (const o of state.active) if (o.status === status) n += 1;
  return n;
}
/** Move waiting events onto the board, in order, while their own kind has room. */
function fill(state: BoardState, cfg: BoardConfig): void {
  if (state.queue.length === 0) return;
  const count = { blocked: activeOf(state, "blocked"), allowed: activeOf(state, "allowed") };
  const waiting: BoardEvent[] = [];
  for (const ev of state.queue) {
    if (count[ev.status] < capFor(ev.status, cfg)) {
      count[ev.status] += 1;
      state.active.push(spawn(ev, state, cfg));
    } else waiting.push(ev);
  }
  state.queue = waiting;
}
/**
 * Add an event. It is drawn at once when its kind is under its cap. At the cap, only every Nth
 * further event of that kind is kept, and it waits for a free slot (never more than the cap).
 * The rest are counted in `skipped`. Nothing is rotated out of a slot.
 */
export function enqueue(state: BoardState, ev: BoardEvent, cfg: BoardConfig): void {
  state.pushed += 1;
  const cap = capFor(ev.status, cfg);
  if (activeOf(state, ev.status) < cap) {
    state.active.push(spawn(ev, state, cfg));
    return;
  }
  let n: number;
  let every: number;
  if (ev.status === "blocked") {
    state.zombieOverflow += 1;
    n = state.zombieOverflow;
    every = cfg.zombieSampleEvery;
  } else {
    state.allowedOverflow += 1;
    n = state.allowedOverflow;
    every = cfg.allowedSampleEvery;
  }
  const waiting = state.queue.filter((q) => q.status === ev.status).length;
  if (sampled(n, every) && waiting < cap) state.queue.push(ev);
  else state.skipped += 1;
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
        state.destroyed.push(destruction(o, "perimeter"));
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
}

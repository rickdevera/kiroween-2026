/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import type { BoardConfig, BoardEvent, BoardState, FlyingObject } from "./types.js";

export const DEFAULT_CONFIG: BoardConfig = {
  cap: 40,
  queueMax: 200,
  blockedDurationMs: 3500,
  allowedDurationMs: 2500,
  hordeDrainPerSec: 20,
};

export function createState(): BoardState {
  return {
    active: [],
    missiles: [],
    downed: 0,
    breached: 0,
    autoElapsedMs: 0,
    queue: [],
    horde: 0,
    finished: 0,
    pushed: 0,
  };
}

function spawn(ev: BoardEvent, cfg: BoardConfig): FlyingObject {
  return {
    id: ev.id,
    status: ev.status,
    origin: ev.origin,
    elapsed: 0,
    duration: ev.status === "blocked" ? cfg.blockedDurationMs : cfg.allowedDurationMs,
  };
}

function fill(state: BoardState, cfg: BoardConfig): void {
  while (state.active.length < cfg.cap && state.queue.length > 0) {
    const ev = state.queue.shift();
    if (ev) state.active.push(spawn(ev, cfg));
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

/** Advance the simulation by dtMs. Finished objects leave, queued events take their place. */
export function step(state: BoardState, dtMs: number, cfg: BoardConfig): void {
  const dt = Math.max(0, dtMs);
  for (const o of state.active) o.elapsed += dt;
  const before = state.active.length;
  // A blocked zombie whose flight ends has reached the house: a breach. Allowed arcs just end.
  state.breached += state.active.filter(
    (o) => o.elapsed >= o.duration && o.status === "blocked",
  ).length;
  state.active = state.active.filter((o) => o.elapsed < o.duration);
  state.finished += before - state.active.length;
  fill(state, cfg);
  if (state.horde > 0 && state.queue.length === 0) {
    const n = Math.min(state.horde, Math.max(1, Math.floor((cfg.hordeDrainPerSec * dt) / 1000)));
    state.horde -= n;
    state.finished += n;
  }
}

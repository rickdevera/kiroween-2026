/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Event shape the board accepts. Declared here so the client does not import from src/server.
 * It carries no domain string: the board only needs status and a resolved origin.
 */
export interface BoardEvent {
  id: string;
  status: "blocked" | "allowed";
  /** Resolved origin (lat in [-90,90], lon in [-180,180]). */
  origin: { lat: number; lon: number };
}

export interface LatLon {
  lat: number;
  lon: number;
}

/** An event currently animating on the board. */
export interface FlyingObject {
  id: string;
  status: "blocked" | "allowed";
  origin: LatLon;
  /** Milliseconds elapsed. */
  elapsed: number;
  /** Total flight time in milliseconds. */
  duration: number;
}

/** A missile in flight from the house toward a fixed target point (canvas pixels). */
export interface Missile {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Milliseconds elapsed. */
  elapsed: number;
  /** Total flight time in milliseconds. */
  duration: number;
  /** Zombie an auto-defense missile was aimed at, so it is not targeted twice. */
  targetId?: string;
}
export interface BoardState {
  active: FlyingObject[];
  missiles: Missile[];
  /** Zombies removed by a missile. */
  downed: number;
  /** Zombies that reached the house. Cosmetic. */
  breached: number;
  /** Milliseconds since auto-defense last fired. */
  autoElapsedMs: number;
  queue: BoardEvent[];
  /** Events aggregated into the horde marker, not individually shown. */
  horde: number;
  /** Events that finished animating or dissolved from the horde. */
  finished: number;
  /** Events ever pushed. */
  pushed: number;
}

export interface BoardConfig {
  /** Max individually visible flying objects. */
  cap: number;
  /** Max events waiting; older extras beyond this join the horde. */
  queueMax: number;
  /** Flight time for blocked zombies (ms). */
  blockedDurationMs: number;
  /** Flight time for allowed arcs (ms). */
  allowedDurationMs: number;
  /** Horde members dissolved per second when there is spare capacity. */
  hordeDrainPerSec: number;
}

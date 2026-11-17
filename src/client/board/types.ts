/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Event shape the board accepts. Declared here so the client does not import from src/server.
 * The optional fields come from the backend stream (its own origin, never an external service).
 * The browser only displays them and picks a face from the domain; it makes no network call with them.
 */
export interface BoardEvent {
  id: string;
  status: "blocked" | "allowed";
  /** Resolved origin (lat in [-90,90], lon in [-180,180]). */
  origin: { lat: number; lon: number };
  /** Normalized (registrable) domain, as produced by the backend normalizer. */
  domain?: string;
  /** Client device name or address. */
  client?: string;
  /** Owning company, when the origin mapper knows it. */
  company?: string;
  /** Country code, or "Unknown" for the fallback origin. */
  country?: string;
}

export interface LatLon {
  lat: number;
  lon: number;
}

/** Zombie life cycle. There is no breach state: every zombie ends shot or detonated. */
export type ZombieState = "inbound" | "shot" | "detonated";
/** An event currently animating on the board. */
export interface FlyingObject {
  id: string;
  status: "blocked" | "allowed";
  origin: LatLon;
  /** Normalized domain of the query, when the event carried one. Used only to pick a face. */
  domain?: string;
  /** Milliseconds elapsed along the flight path. Frozen once a zombie is shot or detonated. */
  elapsed: number;
  /** Total flight time in milliseconds. */
  duration: number;
  /** Zombie state. Allowed arcs stay "inbound" and never use it. */
  state: ZombieState;
  /** Fraction of the flight [0,1) where this zombie auto-detonates. Chosen at launch. */
  detonateAt: number;
  /** Milliseconds since the explosion began. 0 while inbound. */
  explosionMs: number;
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
  /** Zombie an auto-defense missile was aimed at, so it is not targeted twice. Absent for user fire. */
  targetId?: string;
}
export interface BoardState {
  active: FlyingObject[];
  missiles: Missile[];
  /** Game score: zombies the user shot before they auto-detonated. Never a Pi-hole statistic. */
  score: number;
  /** Zombies shot by any missile, user or auto-defense. */
  shot: number;
  /** Zombies that auto-detonated in the perimeter band. */
  detonated: number;
  /** Random source in [0,1). Injectable so tests are deterministic. */
  rand: () => number;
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

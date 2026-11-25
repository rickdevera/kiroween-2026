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
  /** Normalized domain of the query, when the event carried one. */
  domain?: string;
  /** Position in the face cycle, for a zombie. The face is manifest[faceIndex % manifest size]. */
  faceIndex?: number;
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

/** How a zombie was destroyed: a user shot, an auto-defense missile, or a perimeter detonation. */
export type DestroyCause = "user" | "auto" | "perimeter";
/**
 * One zombie destroyed in a frame (R12.2). Carries only the face it launched with (R4.5) and how
 * it died, never the domain, so The Fallen panel cannot receive it (R12.1).
 */
export interface Destruction {
  faceIndex?: number;
  cause: DestroyCause;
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
  /**
   * Zombies destroyed since the board last cleared this list, in order. The board clears it at
   * the start of each frame, so after a frame it is that frame's list (R12.2). It sits beside the
   * counters above and changes none of them.
   */
  destroyed: Destruction[];
  /** Random source in [0,1). Injectable so tests are deterministic. */
  rand: () => number;
  /** Milliseconds since auto-defense last fired. */
  autoElapsedMs: number;
  /** Sampled events waiting for a free slot of their own kind. Never longer than that kind's cap. */
  queue: BoardEvent[];
  /** Events that finished animating. */
  finished: number;
  /** Events counted at a kind's cap and not drawn (sampled out, or no room to wait). */
  skipped: number;
  /** Events ever pushed. Always active + queue + finished + skipped. */
  pushed: number;
  /** Blocked events that arrived while zombies were at the cap. Drives 1-in-N sampling. */
  zombieOverflow: number;
  /** Allowed events that arrived while arcs were at the cap. Drives 1-in-N sampling. */
  allowedOverflow: number;
  /** Zombies drawn so far. Cycles the face manifest in order. */
  faceSeq: number;
}

export interface BoardConfig {
  /** Max zombies on screen. */
  zombieCap: number;
  /** Max allowed arcs on screen. Separate from the zombie cap. */
  allowedCap: number;
  /** At the zombie cap, draw 1 in this many further blocked events. */
  zombieSampleEvery: number;
  /** At the arc cap, draw 1 in this many further allowed events. */
  allowedSampleEvery: number;
  /** Flight time for blocked zombies (ms). */
  blockedDurationMs: number;
  /** Flight time for allowed arcs (ms). */
  allowedDurationMs: number;
}

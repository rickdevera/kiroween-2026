/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */

/**
 * Synthetic fallback source (R2.1).
 *
 * Generates synthetic QueryEvent objects with realistic domains, client IPs,
 * and a natural mix of blocked/allowed statuses. Replays them on a configurable
 * interval with the same event shape as the live Pi-hole source. Used only when the
 * bundled dataset is missing or unreadable; the server tags it "replay", so the board
 * shows the REPLAY label (R2.2). It carries no speed (R2.7).
 *
 * isDemoMode = true marks the events as not live. The stream mode, not this flag, picks the label.
 * This module does NOT render any UI.
 */

import type { QueryEvent } from "../types.js";

export interface DemoSourceOptions {
  /** How often to emit a new event in milliseconds (default 800) */
  intervalMs?: number;
  /** Target ratio of blocked events (0–1, default 0.65) */
  blockedRatio?: number;
  /** Seed the PRNG for deterministic tests */
  seed?: number;
}

/** Realistic ad/tracker domains for demo data */
const DEMO_BLOCKED_DOMAINS = [
  "doubleclick.net",
  "googlesyndication.com",
  "facebook.com",
  "graph.facebook.com",
  "connect.facebook.net",
  "analytics.google.com",
  "pagead2.googlesyndication.com",
  "adservice.google.com",
  "tracking.amazon.com",
  "device-metrics-us.amazon.com",
  "data.flurry.com",
  "api.segment.io",
  "cdn.segment.com",
  "log.pinterest.com",
  "beacon.krxd.net",
  "ads.twitter.com",
  "static.ads-twitter.com",
  "pixel.advertising.com",
  "ssl.google-analytics.com",
  "www.googletagmanager.com",
  "metrics.icloud.com",
  "configuration.apple.com",
  "app-measurement.com",
  "firebaselogging-pa.googleapis.com",
  "crashlytics.com",
  "hermes.ly.com",
  "telemetry.microsoft.com",
  "v10.events.data.microsoft.com",
  "in.appcenter.ms",
  "mobile.pipe.aria.microsoft.com",
];

const DEMO_ALLOWED_DOMAINS = [
  "www.google.com",
  "api.github.com",
  "s3.amazonaws.com",
  "cloudflare.com",
  "www.wikipedia.org",
  "cdn.jsdelivr.net",
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "raw.githubusercontent.com",
  "registry.npmjs.org",
  "update.googleapis.com",
  "time.apple.com",
  "www.youtube.com",
  "i.ytimg.com",
  "duckduckgo.com",
];

const DEMO_CLIENTS = [
  "192.168.1.10",
  "192.168.1.11",
  "192.168.1.20",
  "192.168.1.30",
  "192.168.1.42",
  "roku-player.local",
  "smart-tv.local",
  "macbook-pro.local",
  "iphone-14.local",
  "android-tablet.local",
];

/** Lightweight seeded PRNG (mulberry32) for deterministic test output. */
function mulberry32(seed: number) {
  let s = seed;
  return function () {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickRandom<T>(arr: T[], rand: () => number): T {
  const item = arr[Math.floor(rand() * arr.length)];
  if (item === undefined) throw new Error("pickRandom: empty array");
  return item;
}

let _counter = 0;
function nextId(): string {
  return `demo-${Date.now()}-${++_counter}`;
}

/** Generate a single synthetic QueryEvent. */
export function generateEvent(rand: () => number, blockedRatio: number, now?: number): QueryEvent {
  const isBlocked = rand() < blockedRatio;
  const domain = isBlocked
    ? pickRandom(DEMO_BLOCKED_DOMAINS, rand)
    : pickRandom(DEMO_ALLOWED_DOMAINS, rand);
  return {
    id: nextId(),
    time: now ?? Date.now(),
    domain,
    client: pickRandom(DEMO_CLIENTS, rand),
    status: isBlocked ? "blocked" : "allowed",
  };
}

export class DemoSource {
  /** True: the events are synthetic, not live. The server tags this source "replay" (R2.2). */
  readonly isDemoMode: boolean = true;

  private readonly intervalMs: number;
  private readonly blockedRatio: number;
  private readonly rand: () => number;
  private timer: ReturnType<typeof setInterval> | null = null;
  private listeners: Array<(event: QueryEvent) => void> = [];

  constructor(options: DemoSourceOptions = {}) {
    this.intervalMs = options.intervalMs ?? 800;
    this.blockedRatio = options.blockedRatio ?? 0.65;
    this.rand = mulberry32(options.seed ?? Date.now());
  }

  /** Register a callback that receives each emitted QueryEvent. */
  onEvent(handler: (event: QueryEvent) => void): void {
    this.listeners.push(handler);
  }

  /** Start replaying synthetic events at the configured interval. */
  start(): void {
    if (this.timer !== null) return;
    this.timer = setInterval(() => {
      const event = generateEvent(this.rand, this.blockedRatio);
      for (const listener of this.listeners) {
        listener(event);
      }
    }, this.intervalMs);
  }

  /** Stop the replay loop and clean up. */
  stop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /** Emit one event immediately (useful for tests without timers). */
  emitOne(): QueryEvent {
    const event = generateEvent(this.rand, this.blockedRatio);
    for (const listener of this.listeners) {
      listener(event);
    }
    return event;
  }
}

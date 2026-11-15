/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */

/**
 * Unit tests for the demo source.
 *
 * Tests: events have required fields; blocked/allowed ratio is within a sane
 * range; replay fires events at the expected interval.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { DemoSource, generateEvent } from "../../../src/server/demo/source.js";

// Deterministic PRNG seed for reproducible tests
const SEED = 42;

function deterministicRand(seed: number) {
  let s = seed;
  return function () {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("generateEvent", () => {
  const rand = deterministicRand(SEED);

  it("returns an event with all required QueryEvent fields", () => {
    const event = generateEvent(rand, 0.65);
    expect(typeof event.id).toBe("string");
    expect(event.id.length).toBeGreaterThan(0);
    expect(typeof event.time).toBe("number");
    expect(event.time).toBeGreaterThan(0);
    expect(typeof event.domain).toBe("string");
    expect(event.domain.length).toBeGreaterThan(0);
    expect(typeof event.client).toBe("string");
    expect(event.client.length).toBeGreaterThan(0);
    expect(["blocked", "allowed"]).toContain(event.status);
  });

  it("uses the supplied timestamp when provided", () => {
    const now = 1_700_000_000_000;
    const rand2 = deterministicRand(99);
    const event = generateEvent(rand2, 0.5, now);
    expect(event.time).toBe(now);
  });

  it("generates events with distinct IDs on successive calls", () => {
    const rand3 = deterministicRand(7);
    const e1 = generateEvent(rand3, 0.5);
    const e2 = generateEvent(rand3, 0.5);
    expect(e1.id).not.toBe(e2.id);
  });
});

describe("DemoSource — blocked/allowed ratio", () => {
  it("produces blocked/allowed ratio within ±15 pp of target over 200 events", () => {
    const source = new DemoSource({ seed: SEED, blockedRatio: 0.65 });
    let blocked = 0;
    let total = 0;
    for (let i = 0; i < 200; i++) {
      const event = source.emitOne();
      if (event.status === "blocked") blocked++;
      total++;
    }
    const ratio = blocked / total;
    expect(ratio).toBeGreaterThan(0.5);
    expect(ratio).toBeLessThan(0.8);
  });

  it("honors blockedRatio near 0 (mostly allowed)", () => {
    const source = new DemoSource({ seed: SEED, blockedRatio: 0.05 });
    let blocked = 0;
    for (let i = 0; i < 100; i++) {
      const event = source.emitOne();
      if (event.status === "blocked") blocked++;
    }
    expect(blocked).toBeLessThan(25); // at most 25% with ratio 0.05 and variance
  });

  it("honors blockedRatio near 1 (mostly blocked)", () => {
    const source = new DemoSource({ seed: SEED, blockedRatio: 0.95 });
    let blocked = 0;
    for (let i = 0; i < 100; i++) {
      const event = source.emitOne();
      if (event.status === "blocked") blocked++;
    }
    expect(blocked).toBeGreaterThan(75);
  });
});

describe("DemoSource — isDemoMode flag", () => {
  it("always has isDemoMode === true", () => {
    const source = new DemoSource();
    expect(source.isDemoMode).toBe(true);
  });
});

describe("DemoSource — event shape from emitOne", () => {
  it("emitted events have all required QueryEvent fields", () => {
    const source = new DemoSource({ seed: SEED });
    const event = source.emitOne();
    expect(typeof event.id).toBe("string");
    expect(typeof event.time).toBe("number");
    expect(typeof event.domain).toBe("string");
    expect(typeof event.client).toBe("string");
    expect(["blocked", "allowed"]).toContain(event.status);
  });

  it("delivers the emitted event to registered listeners", () => {
    const source = new DemoSource({ seed: SEED });
    const received: unknown[] = [];
    source.onEvent((e) => received.push(e));
    source.emitOne();
    expect(received).toHaveLength(1);
  });
});

describe("DemoSource — interval replay", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("fires events on the configured interval", () => {
    const source = new DemoSource({ intervalMs: 500, seed: SEED });
    const received: unknown[] = [];
    source.onEvent((e) => received.push(e));

    source.start();
    vi.advanceTimersByTime(2_500);
    source.stop();

    // 2500 ms / 500 ms = 5 ticks expected
    expect(received.length).toBe(5);
  });

  it("stops emitting after stop() is called", () => {
    const source = new DemoSource({ intervalMs: 200, seed: SEED });
    const received: unknown[] = [];
    source.onEvent((e) => received.push(e));

    source.start();
    vi.advanceTimersByTime(600); // 3 ticks
    source.stop();
    vi.advanceTimersByTime(600); // would be 3 more if running

    expect(received.length).toBe(3);
  });

  it("does not double-start when start() is called twice", () => {
    const source = new DemoSource({ intervalMs: 300, seed: SEED });
    const received: unknown[] = [];
    source.onEvent((e) => received.push(e));

    source.start();
    source.start(); // second call should be a no-op
    vi.advanceTimersByTime(900);
    source.stop();

    expect(received.length).toBe(3);
  });
});

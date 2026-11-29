/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
/**
 * Status clock (R2.8, R6.1): replay runs the window on event time; live and synthetic keep the
 * wall clock. Property tests drive the real ReplaySource at any speed, gap cap and loop, and
 * compare block rate and Threat Level after each event with the 1x run (R2.4, R2.9, R2.12).
 */
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  clockModeFor,
  clockNow,
  createStatusClock,
  eventTime,
  type EventTiming,
} from "../../../src/client/status/clock.js";
import {
  createStatus,
  recordEvent,
  snapshot,
  WINDOW_MS,
} from "../../../src/client/status/status.js";
import { ReplaySource, type Scheduler } from "../../../src/server/demo/replay.js";
import type { QueryEvent } from "../../../src/server/types.js";

type Status = "blocked" | "allowed";

/** A wall clock the test moves by hand. */
function fakeWall(start = 5_000_000): { now: () => number; advance: (ms: number) => void } {
  let t = start;
  return { now: () => t, advance: (ms) => (t += ms) };
}

/**
 * Replays `input` through ReplaySource with a manual scheduler. The wall clock advances by each
 * scheduled wait, as it would in a browser. Each emitted event goes through the status clock as
 * a payload with `speed` (or without, for `withSpeed` false), and the snapshot after each event
 * plus one frame snapshot after an extra wall-clock delay are recorded.
 */
function run(
  input: QueryEvent[],
  max: number,
  opts: { speed?: number; maxGapMs?: number; loop?: boolean },
  withSpeed = true,
): Array<{ blockRate: number; threatLevel: number; frameBlockRate: number }> {
  const wall = fakeWall();
  const clock = createStatusClock(wall.now);
  const status = createStatus();
  const out: Array<{ blockRate: number; threatLevel: number; frameBlockRate: number }> = [];
  let pending: (() => void) | null = null;
  const scheduler: Scheduler = (fn, ms) => {
    pending = () => {
      wall.advance(ms);
      fn();
    };
    return () => {
      pending = null;
    };
  };
  const src = new ReplaySource(input, { ...opts, scheduler });
  src.onEvent((e) => {
    const timing: EventTiming = { time: e.time };
    if (withSpeed) timing.speed = src.speed;
    recordEvent(status, eventTime(clock, timing), e.status);
    const snap = snapshot(status, clockNow(clock));
    // A per-frame HUD snapshot a while later, before the next event.
    wall.advance(16);
    const frame = snapshot(status, clockNow(clock));
    out.push({
      blockRate: snap.blockRate,
      threatLevel: snap.threatLevel,
      frameBlockRate: frame.blockRate,
    });
    if (out.length >= max) src.stop();
  });
  src.start();
  while (pending && out.length < max) {
    const fn: () => void = pending;
    pending = null;
    fn();
  }
  return out;
}

const eventsArb = fc
  .array(
    fc.record({
      gap: fc.integer({ min: 0, max: 3 * WINDOW_MS }),
      status: fc.constantFrom<Status>("blocked", "allowed"),
    }),
    { minLength: 1, maxLength: 40 },
  )
  .map((xs) => {
    let t = 1_761_868_800_000;
    return xs.map((x, i): QueryEvent => {
      t += x.gap;
      return { id: `e${i}`, time: t, domain: "d.invalid", client: "c", status: x.status };
    });
  });

describe("clock mode", () => {
  it("is replay only when the payload carries speed", () => {
    expect(clockModeFor({ time: 1, speed: 20 })).toBe("replay");
    expect(clockModeFor({ time: 1, speed: 1 })).toBe("replay");
    expect(clockModeFor({ time: 1 })).toBe("wall");
    expect(clockModeFor({})).toBe("wall");
  });

  it("replay records at event time and uses the latest event time as now", () => {
    const wall = fakeWall(99_999_999);
    const c = createStatusClock(wall.now);
    expect(eventTime(c, { time: 1000, speed: 20 })).toBe(1000);
    expect(clockNow(c)).toBe(1000);
    wall.advance(500_000);
    expect(clockNow(c)).toBe(1000);
    expect(eventTime(c, { time: 4000, speed: 20 })).toBe(4000);
    expect(clockNow(c)).toBe(4000);
  });

  it("live and synthetic keep the wall clock, ignoring the payload time", () => {
    const wall = fakeWall(10_000);
    const c = createStatusClock(wall.now);
    expect(eventTime(c, { time: 1 })).toBe(10_000);
    wall.advance(250);
    expect(clockNow(c)).toBe(10_250);
    expect(eventTime(c, {})).toBe(10_250);
  });
});

describe("status clock properties (R2.4, R2.8, R2.9, R2.12)", () => {
  it("block rate and Threat Level after each event equal those at 1x, for any speed and gap cap", () => {
    fc.assert(
      fc.property(
        eventsArb,
        fc.double({ min: 0.1, max: 200, noNaN: true }),
        fc.option(fc.integer({ min: 1, max: 2 * WINDOW_MS }), { nil: undefined }),
        fc.boolean(),
        (events, speed, maxGapMs, loop) => {
          const max = events.length * (loop ? 3 : 1);
          const base = run(events, max, { loop });
          const opts = maxGapMs === undefined ? { speed, loop } : { speed, maxGapMs, loop };
          const fast = run(events, max, opts);
          expect(fast).toHaveLength(base.length);
          expect(fast.map((r) => [r.blockRate, r.threatLevel])).toEqual(
            base.map((r) => [r.blockRate, r.threatLevel]),
          );
          // The per-frame snapshot uses replay time too, so it matches the after-event value.
          for (const r of fast) expect(r.frameBlockRate).toBe(r.blockRate);
        },
      ),
    );
  });

  it("looped replay: recorded times never go backward, so the window stays valid", () => {
    fc.assert(
      fc.property(eventsArb, (events) => {
        const c = createStatusClock(() => 0);
        const seen: number[] = [];
        let pending: (() => void) | null = null;
        const src = new ReplaySource(events, {
          loop: true,
          scheduler: (fn) => {
            pending = fn;
            return () => (pending = null);
          },
        });
        src.onEvent((e) => {
          seen.push(eventTime(c, { time: e.time, speed: 1 }));
          if (seen.length >= events.length * 3) src.stop();
        });
        src.start();
        while (pending) {
          const fn: () => void = pending;
          pending = null;
          fn();
        }
        for (let i = 1; i < seen.length; i++) {
          expect(seen[i]).toBeGreaterThanOrEqual(seen[i - 1] as number);
        }
      }),
    );
  });

  it("live and synthetic behavior is unchanged: recording and snapshots use the wall clock", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            wait: fc.integer({ min: 0, max: 90_000 }),
            status: fc.constantFrom<Status>("blocked", "allowed"),
            time: fc.integer(),
          }),
          { minLength: 1, maxLength: 40 },
        ),
        (items) => {
          // Old behavior: record at Date.now() and snapshot at Date.now(), here a fake wall.
          const wall = fakeWall();
          const clock = createStatusClock(wall.now);
          const viaClock = createStatus();
          const old = createStatus();
          for (const it of items) {
            wall.advance(it.wait);
            recordEvent(viaClock, eventTime(clock, { time: it.time }), it.status);
            recordEvent(old, wall.now(), it.status);
            expect(snapshot(viaClock, clockNow(clock))).toEqual(snapshot(old, wall.now()));
          }
        },
      ),
    );
  });
});

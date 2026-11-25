/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
/**
 * Replay clock line (R2.7, R2.12): local date format, hidden without a replay speed, the loop
 * reset to the capture's own time while the status clock keeps the shifted time, and at most
 * one change per second.
 */
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  REPLAY_CLOCK_MIN_INTERVAL_MS,
  captureTime,
  createReplayClock,
  formatLocalDateTime,
  receive,
  replayClockText,
  tick,
} from "../../../src/client/status/replayClock.js";
import { createStatusClock, eventTime } from "../../../src/client/status/clock.js";
import { ReplaySource, type Scheduler } from "../../../src/server/demo/replay.js";
import type { QueryEvent } from "../../../src/server/types.js";

describe("formatLocalDateTime", () => {
  it("formats local time as YYYY-MM-DD HH:MM:SS", () => {
    expect(formatLocalDateTime(new Date(2026, 10, 19, 14, 3, 27).getTime())).toBe(
      "2026-11-19 14:03:27",
    );
    expect(formatLocalDateTime(new Date(2026, 0, 2, 3, 4, 5, 999).getTime())).toBe(
      "2026-01-02 03:04:05",
    );
  });

  it("property: the text matches the format and reads back to the same local second", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 4_102_444_800_000 }), (ms) => {
        const text = formatLocalDateTime(ms);
        const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(text);
        expect(m).not.toBeNull();
        const [, y, mo, d, h, mi, s] = (m ?? []).map(Number);
        const back = new Date(y ?? 0, (mo ?? 1) - 1, d, h, mi, s);
        // Same local wall time (a repeated DST hour reads back to its first occurrence).
        expect(formatLocalDateTime(back.getTime())).toBe(text);
        expect(back.getSeconds()).toBe(new Date(ms).getSeconds());
      }),
    );
  });
});

describe("replayClockText", () => {
  const t = new Date(2026, 10, 19, 14, 3, 27).getTime();

  it("is hidden for live and the synthetic generator (no speed)", () => {
    expect(replayClockText({ time: t })).toBeNull();
    expect(replayClockText({})).toBeNull();
  });

  it("shows the event time for a replay", () => {
    expect(replayClockText({ time: t, speed: 20 })).toBe("2026-11-19 14:03:27");
    expect(replayClockText({ speed: 1 })).toBeNull();
  });

  it("subtracts the pass shift", () => {
    expect(captureTime(t + 5000, 5000)).toBe(t);
    expect(replayClockText({ time: t + 86_400_000, speed: 2, passShiftMs: 86_400_000 })).toBe(
      "2026-11-19 14:03:27",
    );
  });
});

/** Runs a looping ReplaySource for `max` events and records each event with its pass shift. */
function drainLoop(events: QueryEvent[], max: number): Array<{ e: QueryEvent; shift: number }> {
  let pending: (() => void) | null = null;
  const scheduler: Scheduler = (fn) => {
    pending = fn;
    return () => (pending = null);
  };
  const src = new ReplaySource(events, { scheduler, loop: true, speed: 50 });
  const out: Array<{ e: QueryEvent; shift: number }> = [];
  src.onEvent((e) => out.push({ e, shift: src.currentPassShiftMs }));
  src.start();
  while (pending && out.length < max) {
    const run: () => void = pending;
    pending = null;
    run();
  }
  src.stop();
  return out;
}

describe("loop reset (R2.12)", () => {
  it("property: after a loop pass the clock shows the capture's own time; status clock stays shifted", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 600_000 }), { minLength: 1, maxLength: 12 }),
        fc.integer({ min: 1_600_000_000_000, max: 1_900_000_000_000 }),
        (offsets, base) => {
          const events = offsets.map((o, i) => ({
            id: `e${i}`,
            time: base + o,
            domain: "allowed-1.invalid",
            client: "demo",
            status: "allowed" as const,
          }));
          const n = events.length;
          const out = drainLoop(events, n * 3);
          expect(out).toHaveLength(n * 3);
          const status = createStatusClock(() => 0);
          let prevStatus = -Infinity;
          out.forEach(({ e, shift }, k) => {
            const first = out[k % n];
            if (!first) throw new Error("missing pass-0 event");
            // Pass 0 has no shift; later passes do, and subtracting it gives the pass-0 time.
            if (k < n) expect(shift).toBe(0);
            else expect(shift).toBeGreaterThan(0);
            expect(captureTime(e.time, shift)).toBe(first.e.time);
            const timing = { time: e.time, speed: 50, passShiftMs: shift };
            expect(replayClockText(timing)).toBe(formatLocalDateTime(first.e.time));
            // The status clock records the shifted time, which never goes backward.
            const recorded = eventTime(status, timing);
            expect(recorded).toBe(e.time);
            expect(recorded).toBeGreaterThanOrEqual(prevStatus);
            prevStatus = recorded;
          });
        },
      ),
      { numRuns: 50 },
    );
  });
});

describe("update rate", () => {
  it("shows the first replay event at once and hides nothing until a message says so", () => {
    const c = createReplayClock();
    expect(tick(c, 0)).toBe(false);
    receive(c, { time: 1000, speed: 2 });
    expect(tick(c, 5)).toBe(true);
    expect(c.shown).toBe(formatLocalDateTime(1000));
  });

  it("property: the text changes at most once per second and the latest message wins", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            gap: fc.integer({ min: 0, max: 1500 }),
            time: fc.integer({ min: 0, max: 4_000_000_000_000 }),
          }),
          { minLength: 1, maxLength: 60 },
        ),
        (msgs) => {
          const c = createReplayClock();
          let wall = 0;
          const changes: number[] = [];
          for (const m of msgs) {
            wall += m.gap;
            receive(c, { time: m.time, speed: 10 });
            if (tick(c, wall)) changes.push(wall);
          }
          for (let i = 1; i < changes.length; i++) {
            expect((changes[i] ?? 0) - (changes[i - 1] ?? 0)).toBeGreaterThanOrEqual(
              REPLAY_CLOCK_MIN_INTERVAL_MS,
            );
          }
          // Once a second has passed, the latest message is on screen.
          tick(c, wall + REPLAY_CLOCK_MIN_INTERVAL_MS);
          const last = msgs[msgs.length - 1];
          expect(c.shown).toBe(formatLocalDateTime(last?.time ?? 0));
        },
      ),
    );
  });
});

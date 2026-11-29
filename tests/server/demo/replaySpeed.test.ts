/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
/**
 * Replay speed, gap cap, start offset and looping (R2.4, R2.9-R2.12), the env reader (R2.11)
 * and the bundled dataset loader (R2.1, R2.13).
 */
import { describe, it, expect, afterEach } from "vitest";
import fc from "fast-check";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  DATASET_ANCHOR_MS,
  DATASET_CLIENT,
  DEFAULT_DEMO_DATASET_PATH,
  ReplaySource,
  datasetAnchor,
  datasetToEvents,
  loadDatasetEvents,
  readReplayEnv,
  replayWait,
  type Scheduler,
} from "../../../src/server/demo/replay.js";
import type { QueryEvent } from "../../../src/server/types.js";

const ev = (id: string, time: number, status: "blocked" | "allowed" = "blocked"): QueryEvent => ({
  id,
  time,
  domain: "example.test",
  client: "c1",
  status,
});

/** Runs a source to `max` events with a scheduler that fires at once and records each wait. */
function drain(src: ReplaySource, max: number): { events: QueryEvent[]; waits: number[] } {
  const events: QueryEvent[] = [];
  const waits: number[] = [];
  let pending: (() => void) | null = null;
  const run = (): void => {
    while (pending && events.length < max) {
      const fn = pending;
      pending = null;
      fn();
    }
  };
  // Inject the scheduler through a fresh source with the same events.
  const scheduler: Scheduler = (fn, ms) => {
    waits.push(ms);
    pending = fn;
    return () => {
      pending = null;
    };
  };
  (src as unknown as { scheduler: Scheduler }).scheduler = scheduler;
  src.onEvent((e) => {
    events.push(e);
    if (events.length >= max) src.stop();
  });
  src.start();
  run();
  return { events, waits };
}

const timesArb = fc.array(fc.integer({ min: 0, max: 10_000_000 }), { minLength: 1, maxLength: 40 });
const speedArb = fc.double({ min: 0.1, max: 200, noNaN: true });
const statusArb = fc.constantFrom<"blocked" | "allowed">("blocked", "allowed");

describe("replayWait", () => {
  it("is min(gap, maxGap) / speed", () => {
    expect(replayWait(1000, 1)).toBe(1000);
    expect(replayWait(1000, 20)).toBe(50);
    expect(replayWait(1000, 2, 300)).toBe(150);
    expect(replayWait(100, 2, 300)).toBe(50);
    expect(replayWait(-5, 1)).toBe(0);
  });
});

describe("ReplaySource options", () => {
  it("rejects a non-positive speed", () => {
    expect(() => new ReplaySource([ev("a", 1)], { speed: 0 })).toThrow(RangeError);
    expect(() => new ReplaySource([ev("a", 1)], { speed: Number.NaN })).toThrow(RangeError);
  });

  it("keeps each event's status (no all-blocked assumption)", () => {
    const src = new ReplaySource([ev("a", 1, "allowed"), ev("b", 2, "blocked")]);
    const { events } = drain(src, 2);
    expect(events.map((e) => e.status)).toEqual(["allowed", "blocked"]);
  });

  it("start offset skips exactly the earlier events", () => {
    const src = new ReplaySource([ev("a", 1000), ev("b", 1400), ev("c", 1500), ev("d", 2000)], {
      startMs: 400,
    });
    expect(src.count).toBe(3);
    expect(drain(src, 10).events.map((e) => e.id)).toEqual(["b", "c", "d"]);
  });

  it("loops: pass 2 shifts by the replayed length plus one average gap, with new ids", () => {
    // start point 1000, last 1300: length 300; average gap 150.
    const src = new ReplaySource([ev("a", 1000), ev("b", 1100), ev("c", 1300)], { loop: true });
    expect(src.passShiftMs).toBe(450);
    const { events, waits } = drain(src, 6);
    expect(events.map((e) => e.time)).toEqual([1000, 1100, 1300, 1450, 1550, 1750]);
    expect(events.map((e) => e.id)).toEqual(["a", "b", "c", "a~p1", "b~p1", "c~p1"]);
    expect(waits.slice(0, 5)).toEqual([100, 200, 150, 100, 200]);
  });

  it("every loop pass begins at the start point", () => {
    const src = new ReplaySource([ev("a", 0), ev("b", 100), ev("c", 200)], {
      loop: true,
      startMs: 50,
    });
    const { events } = drain(src, 4);
    expect(events.map((e) => e.id)).toEqual(["b", "c", "b~p1", "c~p1"]);
  });
});

describe("replay properties (R2.4, R2.9-R2.12)", () => {
  it("for any speed, order and original timestamps are unchanged", () => {
    fc.assert(
      fc.property(timesArb, speedArb, (times, speed) => {
        const input = times.map((t, i) => ev(`e${i}`, t));
        const at1 = drain(new ReplaySource(input), input.length).events;
        const atS = drain(new ReplaySource(input, { speed }), input.length).events;
        expect(atS).toEqual(at1);
        expect(atS.map((e) => e.time)).toEqual([...times].sort((a, b) => a - b));
      }),
    );
  });

  it("each wait equals min(gap, maxGap) / speed", () => {
    fc.assert(
      fc.property(
        timesArb,
        speedArb,
        fc.option(fc.integer({ min: 1, max: 1_000_000 }), { nil: undefined }),
        (times, speed, maxGapMs) => {
          const input = times.map((t, i) => ev(`e${i}`, t));
          const opts = maxGapMs === undefined ? { speed } : { speed, maxGapMs };
          const { events, waits } = drain(new ReplaySource(input, opts), input.length);
          expect(waits).toHaveLength(Math.max(0, events.length - 1));
          waits.forEach((w, i) => {
            const gap = (events[i + 1] as QueryEvent).time - (events[i] as QueryEvent).time;
            const capped = maxGapMs === undefined ? gap : Math.min(gap, maxGapMs);
            expect(w).toBeCloseTo(capped / speed, 9);
          });
        },
      ),
    );
  });

  it("looped passes never move time backward and ids stay unique", () => {
    fc.assert(
      fc.property(
        timesArb,
        fc.integer({ min: 0, max: 5_000_000 }),
        fc.integer({ min: 2, max: 4 }),
        (times, startMs, passes) => {
          const input = times.map((t, i) => ev(`e${i}`, t));
          const src = new ReplaySource(input, { loop: true, startMs });
          if (src.count === 0) return;
          const { events } = drain(src, src.count * passes);
          expect(events).toHaveLength(src.count * passes);
          for (let i = 1; i < events.length; i++) {
            expect((events[i] as QueryEvent).time).toBeGreaterThanOrEqual(
              (events[i - 1] as QueryEvent).time,
            );
          }
          expect(new Set(events.map((e) => e.id)).size).toBe(events.length);
        },
      ),
    );
  });

  it("the start offset skips exactly the events before the start point", () => {
    fc.assert(
      fc.property(timesArb, fc.integer({ min: 0, max: 10_000_000 }), (times, startMs) => {
        const input = times.map((t, i) => ev(`e${i}`, t));
        const first = Math.min(...times);
        const expected = input
          .filter((e) => e.time >= first + startMs)
          .sort((a, b) => a.time - b.time || Number(a.id.slice(1)) - Number(b.id.slice(1)))
          .map((e) => e.id);
        const src = new ReplaySource(input, { startMs });
        expect(src.count).toBe(expected.length);
        expect(drain(src, input.length).events.map((e) => e.id)).toEqual(expected);
      }),
    );
  });

  it("status passes through unchanged at any speed", () => {
    fc.assert(
      fc.property(fc.array(statusArb, { minLength: 1 }), speedArb, (statuses, speed) => {
        const input = statuses.map((s, i) => ev(`e${i}`, i * 10, s));
        const out = drain(new ReplaySource(input, { speed }), input.length).events;
        expect(out.map((e) => e.status)).toEqual(statuses);
      }),
    );
  });
});

describe("readReplayEnv (R2.9-R2.11)", () => {
  it("defaults: speed 1, start 0, no cap, no error", () => {
    expect(readReplayEnv({})).toEqual({ speed: 1, startMs: 0, errors: [] });
  });

  it("reads valid values", () => {
    expect(
      readReplayEnv({ REPLAY_SPEED: "20", REPLAY_MAX_GAP_MS: "5000", REPLAY_START_MS: "60000" }),
    ).toEqual({ speed: 20, maxGapMs: 5000, startMs: 60000, errors: [] });
    expect(readReplayEnv({ REPLAY_SPEED: "0.1" }).speed).toBe(0.1);
    expect(readReplayEnv({ REPLAY_SPEED: "200" }).speed).toBe(200);
  });

  it.each(["abc", "0", "0.05", "201", "-3", "Infinity", "NaN"])(
    "REPLAY_SPEED=%s logs one line and uses 1",
    (v) => {
      const r = readReplayEnv({ REPLAY_SPEED: v });
      expect(r.speed).toBe(1);
      expect(r.errors).toHaveLength(1);
      expect(r.errors[0]).toContain("REPLAY_SPEED");
    },
  );

  it("bad gap cap and start offset are treated as unset", () => {
    const r = readReplayEnv({ REPLAY_MAX_GAP_MS: "x", REPLAY_START_MS: "-1" });
    expect(r.maxGapMs).toBeUndefined();
    expect(r.startMs).toBe(0);
    expect(r.errors).toHaveLength(2);
  });
});

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
function tmpFile(content: string | null): string {
  const dir = mkdtempSync(join(tmpdir(), "dataset-"));
  dirs.push(dir);
  const f = join(dir, "d.json");
  if (content !== null) writeFileSync(f, content);
  return f;
}

describe("bundled dataset (R2.1, R2.13)", () => {
  it("builds QueryEvents at a fixed anchor, keeping status", () => {
    const out = datasetToEvents({
      version: 1,
      events: [
        { offsetMs: 0, status: "blocked", domain: "tracker.com" },
        { offsetMs: 250, status: "allowed", domain: "allowed-3.invalid" },
      ],
    });
    expect(out).toEqual([
      {
        id: "ds-0",
        time: DATASET_ANCHOR_MS,
        domain: "tracker.com",
        client: DATASET_CLIENT,
        status: "blocked",
      },
      {
        id: "ds-1",
        time: DATASET_ANCHOR_MS + 250,
        domain: "allowed-3.invalid",
        client: DATASET_CLIENT,
        status: "allowed",
      },
    ]);
  });

  it("anchors events to the dataset's startTime when present", () => {
    const start = Date.UTC(2026, 10, 19, 14, 3, 27);
    const raw = {
      version: 1,
      startTime: start,
      events: [
        { offsetMs: 0, status: "blocked", domain: "tracker.com" },
        { offsetMs: 1500, status: "allowed", domain: "allowed-3.invalid" },
      ],
    };
    expect(datasetAnchor(raw)).toBe(start);
    expect(datasetToEvents(raw).map((e) => e.time)).toEqual([start, start + 1500]);
    // An explicit fallback anchor does not override startTime.
    expect(datasetToEvents(raw, 5).map((e) => e.time)).toEqual([start, start + 1500]);
    const out = loadDatasetEvents(tmpFile(JSON.stringify(raw)));
    expect(out?.map((e) => e.time)).toEqual([start, start + 1500]);
    // Events still carry only the QueryEvent fields.
    expect(Object.keys(out?.[0] ?? {})).toEqual(["id", "time", "domain", "client", "status"]);
  });
  it("a dataset without a usable startTime keeps the fixed anchor", () => {
    const events = [{ offsetMs: 10, status: "blocked", domain: "tracker.com" }];
    expect(datasetToEvents({ version: 1, events })[0]?.time).toBe(DATASET_ANCHOR_MS + 10);
    for (const startTime of [null, "2026-11-19", -1, Number.NaN, {}]) {
      expect(datasetAnchor({ startTime, events })).toBe(DATASET_ANCHOR_MS);
      expect(datasetToEvents({ startTime, events })[0]?.time).toBe(DATASET_ANCHOR_MS + 10);
    }
    expect(datasetToEvents({ events }, 1000)[0]?.time).toBe(1010);
    const out = loadDatasetEvents(tmpFile(JSON.stringify({ version: 1, events })));
    expect(out?.[0]?.time).toBe(DATASET_ANCHOR_MS + 10);
  });
  it("the bundled dataset carries a startTime and its first event is at it", () => {
    const raw = JSON.parse(readFileSync(DEFAULT_DEMO_DATASET_PATH, "utf-8")) as {
      startTime?: unknown;
    };
    expect(typeof raw.startTime).toBe("number");
    expect(loadDatasetEvents(DEFAULT_DEMO_DATASET_PATH)?.[0]?.time).toBe(raw.startTime);
  });
  it("skips malformed events", () => {
    const out = datasetToEvents({
      events: [
        { offsetMs: 0, domain: "no-status.com" },
        { offsetMs: -1, status: "blocked", domain: "a.com" },
        { offsetMs: 1, status: "blocked", domain: "" },
        { offsetMs: 2, status: "allowed", domain: "ok.invalid" },
      ],
    });
    expect(out.map((e) => e.domain)).toEqual(["ok.invalid"]);
  });

  it("missing, malformed, or empty dataset gives undefined (synthetic fallback)", () => {
    expect(loadDatasetEvents(tmpFile(null))).toBeUndefined();
    expect(loadDatasetEvents(tmpFile("not json"))).toBeUndefined();
    expect(loadDatasetEvents(tmpFile('{"version":1,"events":[]}'))).toBeUndefined();
  });

  it("the bundled data/demo-dataset.json loads, with both statuses", () => {
    const out = loadDatasetEvents(DEFAULT_DEMO_DATASET_PATH);
    expect(out).toBeDefined();
    const statuses = new Set((out ?? []).map((e) => e.status));
    expect(statuses).toEqual(new Set(["blocked", "allowed"]));
  });
});

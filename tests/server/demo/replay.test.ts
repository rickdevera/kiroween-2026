/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Tests for the replay source: order, original timestamps, no piholeStatus,
 * gap pacing, bad files, and a fast-check sort/count property.
 */
import { describe, it, expect, afterEach } from "vitest";
import fc from "fast-check";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ReplaySource,
  ReplayFileError,
  loadReplayEvents,
  sortForReplay,
  type Scheduler,
} from "../../../src/server/demo/replay.js";
import type { QueryEvent } from "../../../src/server/types.js";
const ev = (id: string, time: number): QueryEvent => ({
  id,
  time,
  domain: "example.test",
  client: "c1",
  status: "blocked",
});
const rec = (id: string, time: number) =>
  JSON.stringify({ ...ev(id, time), piholeStatus: "GRAVITY" });
/** Manual scheduler: records delays, runs the pending callback on demand. */
function manualScheduler() {
  const delays: number[] = [];
  let pending: (() => void) | null = null;
  const scheduler: Scheduler = (fn, ms) => {
    delays.push(ms);
    pending = fn;
    return () => {
      pending = null;
    };
  };
  return {
    scheduler,
    delays,
    fire: () => {
      const fn = pending;
      pending = null;
      fn?.();
    },
    hasPending: () => pending !== null,
  };
}
const dirs: string[] = [];
function tmpFile(content: string | null): string {
  const dir = mkdtempSync(join(tmpdir(), "replay-"));
  dirs.push(dir);
  const f = join(dir, "c.jsonl");
  if (content !== null) writeFileSync(f, content);
  return f;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
describe("loadReplayEvents", () => {
  it("sorts by time ascending, ties keep file order, keeps original time", () => {
    const f = tmpFile(
      [rec("a", 300), rec("b", 100), rec("c", 100), rec("d", 200)].join("\n") + "\n",
    );
    const out = loadReplayEvents(f);
    expect(out.map((e) => e.id)).toEqual(["b", "c", "d", "a"]);
    expect(out.map((e) => e.time)).toEqual([100, 100, 200, 300]);
  });
  it("emits QueryEvent only, without piholeStatus", () => {
    const out = loadReplayEvents(tmpFile(rec("a", 1) + "\n"));
    expect(Object.keys(out[0] as object).sort()).toEqual([
      "client",
      "domain",
      "id",
      "status",
      "time",
    ]);
  });
  it("skips malformed lines and keeps valid ones", () => {
    const out = loadReplayEvents(tmpFile(["not json", rec("a", 5), "{}"].join("\n")));
    expect(out.map((e) => e.id)).toEqual(["a"]);
  });
  it("throws for a missing file", () => {
    expect(() => loadReplayEvents(tmpFile(null))).toThrow(ReplayFileError);
  });
  it("throws for an empty file", () => {
    expect(() => loadReplayEvents(tmpFile(""))).toThrow(ReplayFileError);
  });
  it("throws for an all-malformed file", () => {
    expect(() => loadReplayEvents(tmpFile('garbage\n{"id":1}\n'))).toThrow(ReplayFileError);
  });
});
describe("ReplaySource", () => {
  it("sets isReplay and reports count", () => {
    const s = new ReplaySource([ev("a", 1), ev("b", 2)]);
    expect(s.isReplay).toBe(true);
    expect(s.count).toBe(2);
  });
  it("emits the first event at once, then waits the original gap before each next", () => {
    const m = manualScheduler();
    const s = new ReplaySource([ev("c", 1700), ev("a", 1000), ev("b", 1250)], {
      scheduler: m.scheduler,
    });
    const got: QueryEvent[] = [];
    s.onEvent((e) => got.push(e));
    s.start();
    expect(got.map((e) => e.id)).toEqual(["a"]);
    expect(m.delays).toEqual([250]);
    m.fire();
    expect(got.map((e) => e.id)).toEqual(["a", "b"]);
    expect(m.delays).toEqual([250, 450]);
    m.fire();
    expect(got.map((e) => e.time)).toEqual([1000, 1250, 1700]);
    expect(m.hasPending()).toBe(false);
  });
  it("stop cancels pending emission", () => {
    const m = manualScheduler();
    const s = new ReplaySource([ev("a", 1), ev("b", 2)], { scheduler: m.scheduler });
    const got: QueryEvent[] = [];
    s.onEvent((e) => got.push(e));
    s.start();
    s.stop();
    m.fire();
    expect(got).toHaveLength(1);
  });
  it("start twice does not double-emit", () => {
    const m = manualScheduler();
    const s = new ReplaySource([ev("a", 1), ev("b", 2)], { scheduler: m.scheduler });
    const got: QueryEvent[] = [];
    s.onEvent((e) => got.push(e));
    s.start();
    s.start();
    expect(got).toHaveLength(1);
  });
});
describe("replay properties", () => {
  it("output is time-sorted and keeps the count", () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 1_000_000 })), (times) => {
        const input = times.map((t, i) => ev(`e${i}`, t));
        const out = sortForReplay(input);
        expect(out).toHaveLength(input.length);
        for (let i = 1; i < out.length; i++) {
          expect((out[i] as QueryEvent).time).toBeGreaterThanOrEqual(
            (out[i - 1] as QueryEvent).time,
          );
        }
      }),
    );
  });
  it("file round trip keeps the count of valid records", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 1_000_000 }), { minLength: 1 }),
        fc.nat({ max: 5 }),
        (times, junk) => {
          const lines = times.map((t, i) => rec(`e${i}`, t));
          for (let j = 0; j < junk; j++) lines.push("junk");
          const out = loadReplayEvents(tmpFile(lines.join("\n")));
          expect(out).toHaveLength(times.length);
          expect(out.map((e) => e.time)).toEqual([...times].sort((a, b) => a - b));
        },
      ),
      { numRuns: 30 },
    );
  });
});

/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
/**
 * Tests for scripts/replay-start.ts (R2.10). Synthetic datasets and captures in a temp dir.
 * Local file I/O only. No network.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import fc from "fast-check";
import { parseIsoDate, readReplayBounds, runReplayStart } from "../../scripts/replay-start.js";
import {
  DATASET_ANCHOR_MS,
  ReplaySource,
  loadDatasetEvents,
  loadReplayEvents,
  type Scheduler,
} from "../../src/server/demo/replay.js";
import type { QueryEvent } from "../../src/server/types.js";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
function tempDir(): string {
  const d = mkdtempSync(join(tmpdir(), "replay-start-"));
  dirs.push(d);
  return d;
}

const HOUR = 3_600_000;
/** 2026-11-21T12:00:00Z. */
const START = Date.UTC(2026, 10, 21, 12);
const SECRET_DOMAIN = "secret-family-bank.example";
const SECRET_CLIENT = "alice-iphone";

/** A dataset with `startTime` (unless null) and events at the given offsets. */
function writeDataset(dir: string, startTime: number | null, offsets: number[]): string {
  const p = join(dir, "dataset.json");
  const events = offsets.map((offsetMs, i) => ({
    offsetMs,
    status: i % 2 === 0 ? "blocked" : "allowed",
    domain: i % 2 === 0 ? "doubleclick.net" : `allowed-${i}.invalid`,
  }));
  const body: Record<string, unknown> = { version: 1, events };
  if (startTime !== null) body["startTime"] = startTime;
  writeFileSync(p, JSON.stringify(body));
  return p;
}

/** A capture with records at the given times, written out of order. */
function writeCapture(dir: string, times: number[]): string {
  const p = join(dir, "capture.jsonl");
  const lines = [...times].reverse().map((time, i) =>
    JSON.stringify({
      id: `q${i}`,
      time,
      domain: SECRET_DOMAIN,
      client: SECRET_CLIENT,
      status: "allowed",
      piholeStatus: "FORWARDED",
    }),
  );
  writeFileSync(p, lines.join("\n") + "\n");
  return p;
}

function ok(args: string[]): number {
  const r = runReplayStart(args);
  if (r.code !== 0) throw new Error(`expected success, got: ${r.err}`);
  expect(r.out).toMatch(/^\d+$/);
  return Number(r.out);
}
function fail(args: string[]): string {
  const r = runReplayStart(args);
  expect(r.code).toBe(1);
  return r.code === 1 ? r.err : "";
}

/** The first event a ReplaySource emits for these events and start offset. */
function firstEmitted(events: QueryEvent[], startMs: number): QueryEvent | undefined {
  const noWait: Scheduler = () => () => {};
  const src = new ReplaySource(events, { startMs, scheduler: noWait });
  let first: QueryEvent | undefined;
  src.onEvent((e) => {
    first ??= e;
  });
  src.start();
  src.stop();
  return first;
}

describe("parseIsoDate", () => {
  it("reads a date-time without a zone as local time", () => {
    expect(parseIsoDate("2026-11-21T18:00")).toBe(new Date(2026, 10, 21, 18, 0).getTime());
    expect(parseIsoDate("2026-11-21T18:00:05")).toBe(new Date(2026, 10, 21, 18, 0, 5).getTime());
    expect(parseIsoDate("2026-11-21")).toBe(new Date(2026, 10, 21).getTime());
  });
  it("reads Z and offsets as that zone", () => {
    expect(parseIsoDate("2026-11-21T18:00Z")).toBe(Date.UTC(2026, 10, 21, 18));
    expect(parseIsoDate("2026-11-21T18:00:00.250Z")).toBe(Date.UTC(2026, 10, 21, 18, 0, 0, 250));
    expect(parseIsoDate("2026-11-21T18:00+01:00")).toBe(Date.UTC(2026, 10, 21, 17));
    expect(parseIsoDate("2026-11-21T18:00-0530")).toBe(Date.UTC(2026, 10, 21, 23, 30));
  });
  it("rejects text that is not an ISO 8601 date", () => {
    for (const bad of ["", "tomorrow", "21/11/2026", "2026-13-01", "2026-02-30", "2025-02-29"]) {
      expect(parseIsoDate(bad)).toBeUndefined();
    }
    expect(parseIsoDate("2026-11-21T24:00")).toBeUndefined();
    expect(parseIsoDate("2026-11-21T18:00+25:00")).toBeUndefined();
  });
});

describe("runReplayStart: dates and files", () => {
  it("measures a local date from the dataset startTime", () => {
    const dir = tempDir();
    const startTime = new Date(2026, 10, 21, 12, 0).getTime();
    const file = writeDataset(dir, startTime, [0, HOUR, 10 * HOUR]);
    expect(ok(["2026-11-21T18:00", file])).toBe(6 * HOUR);
  });

  it("measures a Z date from the dataset startTime", () => {
    const file = writeDataset(tempDir(), START, [0, HOUR, 10 * HOUR]);
    expect(ok(["2026-11-21T18:00Z", file])).toBe(6 * HOUR);
    expect(ok(["2026-11-21T19:30+01:00", file])).toBe(6.5 * HOUR);
  });

  it("uses the earliest record time of a capture .jsonl", () => {
    const file = writeCapture(tempDir(), [START + 2 * HOUR, START, START + 9 * HOUR]);
    expect(readReplayBounds(file)).toEqual({ startMs: START, endMs: START + 9 * HOUR });
    expect(ok(["2026-11-21T15:00Z", file])).toBe(3 * HOUR);
  });

  it("uses the server's fixed anchor for a dataset without startTime", () => {
    const file = writeDataset(tempDir(), null, [0, HOUR, 5 * HOUR]);
    expect(readReplayBounds(file).startMs).toBe(DATASET_ANCHOR_MS);
    const date = new Date(DATASET_ANCHOR_MS + 2 * HOUR).toISOString();
    expect(ok([date, file])).toBe(2 * HOUR);
  });

  it("defaults to data/demo-dataset.json", () => {
    const def = writeDataset(tempDir(), START, [0, 4 * HOUR]);
    const r = runReplayStart(["2026-11-21T13:00Z"], def);
    expect(r).toEqual({ code: 0, out: String(HOUR) });
  });

  it("accepts the start and the last event exactly", () => {
    const file = writeDataset(tempDir(), START, [0, 3 * HOUR]);
    expect(ok([new Date(START).toISOString(), file])).toBe(0);
    expect(ok([new Date(START + 3 * HOUR).toISOString(), file])).toBe(3 * HOUR);
  });
});

describe("runReplayStart: errors", () => {
  it("rejects an unparseable date", () => {
    const file = writeDataset(tempDir(), START, [0, HOUR]);
    expect(fail(["not-a-date", file])).toMatch(/Cannot parse/);
    expect(fail(["2026-11-31T10:00Z", file])).toMatch(/Cannot parse/);
  });
  it("rejects a date before the start", () => {
    const file = writeDataset(tempDir(), START, [0, HOUR]);
    expect(fail(["2026-11-21T11:59:59Z", file])).toMatch(/before the start/);
  });
  it("rejects a date after the last event", () => {
    const file = writeDataset(tempDir(), START, [0, HOUR]);
    expect(fail(["2026-11-21T13:00:01Z", file])).toMatch(/after the last event/);
  });
  it("rejects a missing file", () => {
    const missing = join(tempDir(), "nope.json");
    expect(fail(["2026-11-21T12:00Z", missing])).toMatch(/No file at/);
    expect(fail(["2026-11-21T12:00Z", join(tempDir(), "nope.jsonl")])).toMatch(/No file at/);
  });
  it("rejects an unreadable file", () => {
    const dir = tempDir();
    const garbage = join(dir, "garbage.json");
    writeFileSync(garbage, "{not json");
    expect(fail(["2026-11-21T12:00Z", garbage])).toMatch(/Cannot read dataset/);
    const notDataset = join(dir, "empty.json");
    writeFileSync(notDataset, JSON.stringify({ version: 1, events: [] }));
    expect(fail(["2026-11-21T12:00Z", notDataset])).toMatch(/Cannot read dataset/);
    const badCapture = join(dir, "bad.jsonl");
    writeFileSync(badCapture, "nonsense\n{}\n");
    expect(fail(["2026-11-21T12:00Z", badCapture])).toMatch(/Cannot read capture/);
    const dirAsFile = join(dir, "folder.jsonl");
    mkdirSync(dirAsFile);
    expect(fail(["2026-11-21T12:00Z", dirAsFile])).toMatch(/Cannot read capture/);
  });
  it("rejects a missing date or extra arguments", () => {
    expect(fail([])).toMatch(/Usage/);
    expect(fail(["2026-11-21T12:00Z", "a.json", "extra"])).toMatch(/Usage/);
  });
  it("never puts a domain or client name in a message", () => {
    const file = writeCapture(tempDir(), [START, START + HOUR]);
    for (const args of [
      ["2026-11-21T10:00Z", file],
      ["2026-11-22T10:00Z", file],
      ["2026-11-21T12:30Z", file],
    ]) {
      const r = runReplayStart(args);
      const text = r.code === 0 ? r.out : r.err;
      expect(text).not.toContain(SECRET_DOMAIN);
      expect(text).not.toContain(SECRET_CLIENT);
    }
  });
});

describe("the printed offset starts ReplaySource at the first event at or after the date", () => {
  it("holds for any dataset and date in range (property)", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 1, max: 48 * HOUR }), { minLength: 1, maxLength: 40 }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (rest, frac) => {
          const dir = tempDir();
          const offsets = [0, ...rest].sort((a, b) => a - b);
          const file = writeDataset(dir, START, offsets);
          const last = offsets[offsets.length - 1] ?? 0;
          const dateMs = START + Math.floor(frac * last);
          const r = runReplayStart([new Date(dateMs).toISOString(), file]);
          expect(r.code).toBe(0);
          if (r.code !== 0) return;
          const events = loadDatasetEvents(file) ?? [];
          const first = firstEmitted(events, Number(r.out));
          const expected = events
            .filter((e) => e.time >= dateMs)
            .sort((a, b) => a.time - b.time)[0];
          expect(first?.time).toBe(expected?.time);
          expect(first?.time).toBeGreaterThanOrEqual(dateMs);
        },
      ),
      { numRuns: 50 },
    );
  });

  it("holds for a capture file", () => {
    const times = [
      START,
      START + 10 * 60_000,
      START + 2 * HOUR,
      START + 2 * HOUR + 1,
      START + 5 * HOUR,
    ];
    const file = writeCapture(tempDir(), times);
    const offset = ok(["2026-11-21T13:00Z", file]);
    const first = firstEmitted(loadReplayEvents(file), offset);
    expect(first?.time).toBe(START + 2 * HOUR);
  });
});

describe("command line", () => {
  const tsx = resolve("node_modules/.bin/tsx");
  const script = resolve("scripts/replay-start.ts");

  it("prints only the number on stdout and exits 0", () => {
    const file = writeDataset(tempDir(), START, [0, 4 * HOUR]);
    const r = spawnSync(tsx, [script, "--", "2026-11-21T14:00Z", file], { encoding: "utf-8" });
    expect(r.status).toBe(0);
    expect(r.stdout).toBe(`${2 * HOUR}\n`);
    expect(r.stderr).toBe("");
  });

  it("prints the error on stderr only and exits 1", () => {
    const file = writeCapture(tempDir(), [START, START + HOUR]);
    const r = spawnSync(tsx, [script, "2026-11-22T14:00Z", file], { encoding: "utf-8" });
    expect(r.status).toBe(1);
    expect(r.stdout).toBe("");
    expect(r.stderr).toMatch(/after the last event/);
    expect(r.stderr).not.toContain(SECRET_DOMAIN);
    expect(r.stderr).not.toContain(SECRET_CLIENT);
  });
});

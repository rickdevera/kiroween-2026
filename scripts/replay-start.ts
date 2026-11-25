#!/usr/bin/env tsx
/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
/**
 * Converts a date to a REPLAY_START_MS offset (R2.10).
 *
 * Run: npm run replay:start -- <date> [<file>]
 *
 *   REPLAY_START_MS=$(npm run -s replay:start -- 2026-11-21T18:00)
 *
 * `<date>` is ISO 8601. Without a zone it is local time (`2026-11-21T18:00`); with `Z` or an
 * offset (`+01:00`, `-0500`) it is that zone. `<file>` defaults to data/demo-dataset.json.
 * A dataset is read with the server's dataset reader, so its events sit at `startTime`
 * (or the server's fixed anchor when it has none) plus each offset. A `.jsonl` file is read
 * with the capture reader and starts at its earliest record time. The offset is measured from
 * the first event, which is where ReplaySource measures REPLAY_START_MS from.
 *
 * Prints only the number on stdout. Errors go to stderr with exit 1. Never prints a domain,
 * client or capture line. Local file I/O only; no network call.
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  DEFAULT_DEMO_DATASET_PATH,
  loadDatasetEvents,
  loadReplayEvents,
} from "../src/server/demo/replay.js";
import type { QueryEvent } from "../src/server/types.js";

/** A bad date, a date out of range, or a file that cannot be read. The message is safe to print. */
export class ReplayStartError extends Error {}

/** First and last event time of a replay file, in epoch ms. */
export interface ReplayBounds {
  startMs: number;
  endMs: number;
}

const ISO_DATE =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,3}))?)?(Z|[+-]\d{2}(?::?\d{2})?)?)?$/;

/**
 * Parses an ISO 8601 date or date-time to epoch ms. No zone means local time, including a
 * date with no time (local midnight). `Z` or `+HH:MM` / `+HHMM` / `+HH` means that zone.
 * Returns undefined for anything else, or for a field out of range.
 */
export function parseIsoDate(text: string): number | undefined {
  const m = ISO_DATE.exec(text.trim());
  if (!m) return undefined;
  const [, ys, mos, ds, hs = "0", mis = "0", ss = "0", fs = "0", zone] = m;
  const y = Number(ys);
  const mo = Number(mos);
  const d = Number(ds);
  const h = Number(hs);
  const mi = Number(mis);
  const s = Number(ss);
  const ms = Number(fs.padEnd(3, "0"));
  if (mo < 1 || mo > 12 || h > 23 || mi > 59 || s > 59) return undefined;
  const daysInMonth = new Date(Date.UTC(2000, mo, 0)).getUTCDate();
  const leapFeb = mo === 2 && d === 29 && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0));
  if (d < 1 || d > daysInMonth || leapFeb) return undefined;
  if (zone === undefined) {
    const local = new Date(2000, mo - 1, d, h, mi, s, ms);
    local.setFullYear(y, mo - 1, d);
    return local.getTime();
  }
  const utc = new Date(Date.UTC(2000, mo - 1, d, h, mi, s, ms));
  utc.setUTCFullYear(y, mo - 1, d);
  if (zone === "Z") return utc.getTime();
  const sign = zone.startsWith("-") ? -1 : 1;
  const digits = zone.slice(1).replace(":", "");
  const oh = Number(digits.slice(0, 2));
  const om = digits.length > 2 ? Number(digits.slice(2)) : 0;
  if (oh > 23 || om > 59) return undefined;
  return utc.getTime() - sign * (oh * 60 + om) * 60_000;
}

/** Earliest and latest event time. Undefined for no events. */
export function boundsOf(events: ReadonlyArray<QueryEvent>): ReplayBounds | undefined {
  if (events.length === 0) return undefined;
  let startMs = Infinity;
  let endMs = -Infinity;
  for (const e of events) {
    if (e.time < startMs) startMs = e.time;
    if (e.time > endMs) endMs = e.time;
  }
  return { startMs, endMs };
}

/**
 * Reads a replay file with the server's readers and returns its event time range. A `.jsonl`
 * file is a capture; anything else is a dataset. Throws ReplayStartError for a missing or
 * unreadable file, or one with no events. The message names the path only.
 */
export function readReplayBounds(filePath: string): ReplayBounds {
  if (!existsSync(filePath)) throw new ReplayStartError(`No file at ${filePath}.`);
  let events: QueryEvent[] | undefined;
  if (filePath.toLowerCase().endsWith(".jsonl")) {
    try {
      events = loadReplayEvents(filePath);
    } catch {
      throw new ReplayStartError(`Cannot read capture records from ${filePath}.`);
    }
  } else {
    events = loadDatasetEvents(filePath);
    if (events === undefined) {
      throw new ReplayStartError(`Cannot read dataset events from ${filePath}.`);
    }
  }
  const bounds = boundsOf(events);
  if (bounds === undefined) throw new ReplayStartError(`No events in ${filePath}.`);
  return bounds;
}

/** Offset of `dateMs` from the first event. Throws ReplayStartError outside the file's range. */
export function offsetFor(dateMs: number, bounds: ReplayBounds): number {
  if (dateMs < bounds.startMs) {
    throw new ReplayStartError(
      `Date is before the start (${new Date(bounds.startMs).toISOString()}).`,
    );
  }
  if (dateMs > bounds.endMs) {
    throw new ReplayStartError(
      `Date is after the last event (${new Date(bounds.endMs).toISOString()}).`,
    );
  }
  return dateMs - bounds.startMs;
}

export type RunResult = { code: 0; out: string } | { code: 1; err: string };

const USAGE = "Usage: npm run replay:start -- <date> [<file>]";

/** The whole script without process I/O: arguments in, the stdout line or the stderr line out. */
export function runReplayStart(
  args: ReadonlyArray<string>,
  defaultFile: string = DEFAULT_DEMO_DATASET_PATH,
): RunResult {
  const [dateText, fileArg, ...extra] = args;
  if (dateText === undefined || extra.length > 0) return { code: 1, err: USAGE };
  const dateMs = parseIsoDate(dateText);
  if (dateMs === undefined) {
    return {
      code: 1,
      err: `Cannot parse ${JSON.stringify(dateText)} as an ISO 8601 date. ${USAGE}`,
    };
  }
  try {
    const bounds = readReplayBounds(fileArg ? resolve(fileArg) : defaultFile);
    return { code: 0, out: String(offsetFor(dateMs, bounds)) };
  } catch (err) {
    if (err instanceof ReplayStartError) return { code: 1, err: err.message };
    throw err;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args[0] === "--") args.shift();
  const result = runReplayStart(args);
  if (result.code === 0) {
    console.log(result.out);
  } else {
    console.error(`[replay:start] ${result.err}`);
    process.exit(1);
  }
}

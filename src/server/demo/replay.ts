/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Replay source (R2.1, R2.4, R2.5, R2.6, R2.9-R2.12).
 *
 * Replays a local capture file, or the bundled sanitized dataset, as QueryEvent
 * objects in time order. The wait before each next event is
 * min(gap, maxGapMs) / speed. Event `time` is the original timestamp; only loop
 * passes shift it (forward). `piholeStatus` is dropped. Same onEvent/start/stop
 * shape as DemoSource. Local file I/O only; no domain leaves the process (R1.5).
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readCaptureFile } from "../capture/capture.js";
import type { QueryEvent } from "../types.js";
/** Schedules a callback after a delay and returns a cancel function. Injectable for tests. */
export type Scheduler = (fn: () => void, delayMs: number) => () => void;
const defaultScheduler: Scheduler = (fn, delayMs) => {
  const t = setTimeout(fn, delayMs);
  return () => clearTimeout(t);
};
/** Thrown when a replay file has no valid records. */
export class ReplayFileError extends Error {}
/**
 * Loads a capture file as a time-sorted QueryEvent list (stable on ties).
 * Throws ReplayFileError for a missing, empty, or all-malformed file.
 */
export function loadReplayEvents(filePath: string): QueryEvent[] {
  const records = readCaptureFile(filePath);
  if (records.length === 0) {
    throw new ReplayFileError(`No valid capture records in ${filePath}`);
  }
  return sortForReplay(records);
}
/** Returns QueryEvents sorted by time ascending. Ties keep input order. `piholeStatus` is dropped. */
export function sortForReplay(records: ReadonlyArray<QueryEvent>): QueryEvent[] {
  return records
    .map((r, i) => ({ r, i }))
    .sort((a, b) => a.r.time - b.r.time || a.i - b.i)
    .map(({ r }) => ({
      id: r.id,
      time: r.time,
      domain: r.domain,
      client: r.client,
      status: r.status,
    }));
}
// ---------------------------------------------------------------------------
// Bundled dataset (R2.1, R2.13)
// ---------------------------------------------------------------------------
/** Repository root, reached from src/server/demo/ (or dist/server/demo/). */
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
/** The bundled sanitized dataset: <repo>/data/demo-dataset.json. */
export const DEFAULT_DEMO_DATASET_PATH = resolve(REPO_ROOT, "data", "demo-dataset.json");
/** Fallback anchor for a dataset without `startTime`: offset 0 is 2025-10-31T00:00:00Z. */
export const DATASET_ANCHOR_MS = Date.UTC(2025, 9, 31);
/** Client value for dataset events. The dataset holds no client or device name (R2.13). */
export const DATASET_CLIENT = "demo";
/**
 * The anchor for dataset offsets: the dataset's own `startTime` (epoch ms of the first kept
 * event) when it is a finite number 0 or above, else `fallbackMs`.
 */
export function datasetAnchor(raw: unknown, fallbackMs: number = DATASET_ANCHOR_MS): number {
  if (typeof raw !== "object" || raw === null) return fallbackMs;
  const start = (raw as Record<string, unknown>)["startTime"];
  return typeof start === "number" && Number.isFinite(start) && start >= 0 ? start : fallbackMs;
}
/**
 * Turns parsed dataset JSON into QueryEvents at `anchor + offsetMs`, where the anchor is the
 * dataset's `startTime`, or `fallbackAnchorMs` when the dataset has none.
 * Events with a bad offset, status or domain are skipped. Returns [] for
 * anything that is not a dataset object.
 */
export function datasetToEvents(
  raw: unknown,
  fallbackAnchorMs: number = DATASET_ANCHOR_MS,
): QueryEvent[] {
  if (typeof raw !== "object" || raw === null) return [];
  const events = (raw as Record<string, unknown>)["events"];
  if (!Array.isArray(events)) return [];
  const anchorMs = datasetAnchor(raw, fallbackAnchorMs);
  const out: QueryEvent[] = [];
  events.forEach((e: unknown, i) => {
    if (typeof e !== "object" || e === null) return;
    const { offsetMs, status, domain } = e as Record<string, unknown>;
    if (typeof offsetMs !== "number" || !Number.isFinite(offsetMs) || offsetMs < 0) return;
    if (status !== "blocked" && status !== "allowed") return;
    if (typeof domain !== "string" || domain === "") return;
    out.push({ id: `ds-${i}`, time: anchorMs + offsetMs, domain, client: DATASET_CLIENT, status });
  });
  return out;
}
/**
 * Loads the bundled dataset as QueryEvents. Returns undefined when the file is
 * missing, unreadable, malformed, or holds no valid event, so the caller can
 * fall back to the synthetic generator (R2.1).
 */
export function loadDatasetEvents(
  filePath: string = DEFAULT_DEMO_DATASET_PATH,
  fallbackAnchorMs: number = DATASET_ANCHOR_MS,
): QueryEvent[] | undefined {
  if (!existsSync(filePath)) return undefined;
  try {
    const events = datasetToEvents(JSON.parse(readFileSync(filePath, "utf-8")), fallbackAnchorMs);
    return events.length > 0 ? events : undefined;
  } catch {
    return undefined;
  }
}
// ---------------------------------------------------------------------------
// Environment options (R2.9-R2.11)
// ---------------------------------------------------------------------------
export const MIN_REPLAY_SPEED = 0.1;
export const MAX_REPLAY_SPEED = 200;
/** Replay options read from the environment, plus one error line per bad value. */
export interface ReplayEnvOptions {
  speed: number;
  maxGapMs?: number;
  startMs: number;
  errors: string[];
}
/** A set, non-blank value parsed as a number; undefined when unset or blank. */
function envNumber(env: NodeJS.ProcessEnv, name: string): { raw: string; n: number } | undefined {
  const raw = env[name];
  if (raw === undefined || raw.trim() === "") return undefined;
  return { raw, n: Number(raw) };
}
/**
 * Reads REPLAY_SPEED (default 1, range 0.1 to 200), REPLAY_MAX_GAP_MS (unset
 * means no cap) and REPLAY_START_MS (unset means 0). A bad speed gives one
 * error line and speed 1 (R2.11). A bad gap cap or start offset gives one error
 * line and is treated as unset.
 */
export function readReplayEnv(env: NodeJS.ProcessEnv = process.env): ReplayEnvOptions {
  const errors: string[] = [];
  let speed = 1;
  const s = envNumber(env, "REPLAY_SPEED");
  if (s) {
    if (Number.isFinite(s.n) && s.n >= MIN_REPLAY_SPEED && s.n <= MAX_REPLAY_SPEED) speed = s.n;
    else
      errors.push(
        `[replay] REPLAY_SPEED=${JSON.stringify(s.raw)} is not a number from ` +
          `${MIN_REPLAY_SPEED} to ${MAX_REPLAY_SPEED}; using 1.`,
      );
  }
  const out: ReplayEnvOptions = { speed, startMs: 0, errors };
  const g = envNumber(env, "REPLAY_MAX_GAP_MS");
  if (g) {
    if (Number.isFinite(g.n) && g.n > 0) out.maxGapMs = g.n;
    else
      errors.push(
        `[replay] REPLAY_MAX_GAP_MS=${JSON.stringify(g.raw)} is not a positive number; no cap.`,
      );
  }
  const st = envNumber(env, "REPLAY_START_MS");
  if (st) {
    if (Number.isFinite(st.n) && st.n >= 0) out.startMs = st.n;
    else
      errors.push(
        `[replay] REPLAY_START_MS=${JSON.stringify(st.raw)} is not a number 0 or above; using 0.`,
      );
  }
  return out;
}
// ---------------------------------------------------------------------------
// ReplaySource
// ---------------------------------------------------------------------------
export interface ReplaySourceOptions {
  /** Timer used to wait between events. Defaults to setTimeout. */
  scheduler?: Scheduler;
  /** Playback multiplier. Default 1. Changes only the waits, never the timestamps (R2.4). */
  speed?: number;
  /** Cap on each wait between consecutive events, before speed. Default none (R2.9). */
  maxGapMs?: number;
  /** Start this many ms after the first event; earlier events are skipped. Default 0 (R2.10). */
  startMs?: number;
  /** Start again from the start point after the last event. Default false (R2.12). */
  loop?: boolean;
}
/** The wait before the next event: min(gap, maxGapMs) / speed, never negative (R2.9). */
export function replayWait(gapMs: number, speed: number, maxGapMs?: number): number {
  const capped = maxGapMs === undefined ? gapMs : Math.min(gapMs, maxGapMs);
  return Math.max(0, capped) / speed;
}
export class ReplaySource {
  /** True. Signals that this is a replay of captured data, not live traffic (R2.5). */
  readonly isReplay: boolean = true;
  /** Playback multiplier, sent with each event payload (R2.7). */
  readonly speed: number;
  private readonly events: QueryEvent[];
  private readonly scheduler: Scheduler;
  private readonly maxGapMs: number | undefined;
  private readonly loop: boolean;
  /** Time shift added per loop pass: replayed length plus one average gap (R2.12). */
  readonly passShiftMs: number;
  private listeners: Array<(event: QueryEvent) => void> = [];
  private cancel: (() => void) | null = null;
  private index = 0;
  private pass = 0;
  private running = false;
  private emittingShiftMs = 0;
  /** `events` may be unsorted capture data; it is sorted here. */
  constructor(events: ReadonlyArray<QueryEvent>, options: ReplaySourceOptions = {}) {
    const speed = options.speed ?? 1;
    if (!Number.isFinite(speed) || speed <= 0) {
      throw new RangeError(`Replay speed must be a positive number, got ${speed}`);
    }
    this.speed = speed;
    this.scheduler = options.scheduler ?? defaultScheduler;
    this.maxGapMs = options.maxGapMs;
    this.loop = options.loop ?? false;
    const sorted = sortForReplay(events);
    const startPoint = (sorted[0]?.time ?? 0) + Math.max(0, options.startMs ?? 0);
    this.events = sorted.filter((e) => e.time >= startPoint);
    const first = this.events[0];
    const last = this.events[this.events.length - 1];
    const length = last === undefined ? 0 : last.time - startPoint;
    const avgGap =
      first !== undefined && last !== undefined && this.events.length > 1
        ? (last.time - first.time) / (this.events.length - 1)
        : 0;
    // At least 1 ms, so a pass never lands on the previous pass's last timestamp.
    this.passShiftMs = Math.max(1, Math.round(length + avgGap));
  }
  /**
   * The time shift of the event being emitted now: pass x passShiftMs, 0 on the first pass.
   * Read it inside an onEvent handler. Subtracting it gives the capture's own time (R2.12).
   */
  get currentPassShiftMs(): number {
    return this.emittingShiftMs;
  }
  /** Number of events in one pass (after the start offset). */
  get count(): number {
    return this.events.length;
  }
  /** Register a callback that receives each emitted QueryEvent. */
  onEvent(handler: (event: QueryEvent) => void): void {
    this.listeners.push(handler);
  }
  /** Emit the first event now, then each next event after its (capped, scaled) gap. */
  start(): void {
    if (this.running) return;
    this.running = true;
    this.step();
  }
  /** Stop replay and cancel the pending timer. */
  stop(): void {
    this.running = false;
    if (this.cancel) {
      this.cancel();
      this.cancel = null;
    }
  }
  /** The event at `index` in pass `pass`: shifted time and a unique id after pass 0. */
  private eventAt(index: number, pass: number): QueryEvent | undefined {
    const e = this.events[index];
    if (e === undefined) return undefined;
    if (pass === 0) return e;
    return { ...e, id: `${e.id}~p${pass}`, time: e.time + pass * this.passShiftMs };
  }
  private step(): void {
    this.cancel = null;
    if (!this.running) return;
    const event = this.eventAt(this.index, this.pass);
    if (event === undefined) {
      this.running = false;
      return;
    }
    this.emittingShiftMs = this.pass * this.passShiftMs;
    this.index++;
    if (this.index >= this.events.length && this.loop) {
      this.index = 0;
      this.pass++;
    }
    for (const listener of this.listeners) listener(event);
    if (!this.running) return;
    const next = this.eventAt(this.index, this.pass);
    if (next === undefined) {
      this.running = false;
      return;
    }
    this.cancel = this.scheduler(
      () => this.step(),
      replayWait(next.time - event.time, this.speed, this.maxGapMs),
    );
  }
}

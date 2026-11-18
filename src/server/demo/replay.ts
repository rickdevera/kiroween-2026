/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Replay source (R2.5, R2.6).
 *
 * Replays a local capture file as QueryEvent objects, in time order, at the
 * original gaps (1x). Event `time` is the original timestamp. `piholeStatus`
 * is dropped. Same onEvent/start/stop shape as DemoSource. Local file I/O only;
 * no domain leaves the process (R1.5).
 */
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
export interface ReplaySourceOptions {
  /** Timer used to wait between events. Defaults to setTimeout. */
  scheduler?: Scheduler;
}
export class ReplaySource {
  /** True. Signals that this is a replay of captured data, not live traffic (R2.5). */
  readonly isReplay: boolean = true;
  private readonly events: QueryEvent[];
  private readonly scheduler: Scheduler;
  private listeners: Array<(event: QueryEvent) => void> = [];
  private cancel: (() => void) | null = null;
  private index = 0;
  private running = false;
  /** `events` may be unsorted capture data; it is sorted here. */
  constructor(events: ReadonlyArray<QueryEvent>, options: ReplaySourceOptions = {}) {
    this.events = sortForReplay(events);
    this.scheduler = options.scheduler ?? defaultScheduler;
  }
  /** Number of events that will be replayed. */
  get count(): number {
    return this.events.length;
  }
  /** Register a callback that receives each emitted QueryEvent. */
  onEvent(handler: (event: QueryEvent) => void): void {
    this.listeners.push(handler);
  }
  /** Emit the first event now, then each next event after its original gap. Runs once. */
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
  private step(): void {
    this.cancel = null;
    if (!this.running) return;
    const event = this.events[this.index];
    if (event === undefined) {
      this.running = false;
      return;
    }
    this.index++;
    for (const listener of this.listeners) listener(event);
    const next = this.events[this.index];
    if (next === undefined) {
      this.running = false;
      return;
    }
    this.cancel = this.scheduler(() => this.step(), Math.max(0, next.time - event.time));
  }
}

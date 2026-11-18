/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Capture mode: append live Pi-hole queries to a local JSON Lines file.
 *
 * One record per line: the QueryEvent fields plus the raw Pi-hole status
 * string. Ids already in the file (from earlier polls or earlier runs) are
 * never written again. Local file I/O only; nothing leaves the process.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { QueryEvent } from "../types.js";

/** A captured query: QueryEvent plus the raw Pi-hole status. */
export interface CaptureRecord extends QueryEvent {
  piholeStatus: string | null;
}

/** Default capture file, relative to the process working directory. */
export const DEFAULT_CAPTURE_PATH = resolve("data/capture/capture.jsonl");

/** Parses one JSONL line into a CaptureRecord, or undefined when malformed. */
export function parseCaptureLine(line: string): CaptureRecord | undefined {
  try {
    const v: unknown = JSON.parse(line);
    if (typeof v !== "object" || v === null) return undefined;
    const r = v as Record<string, unknown>;
    if (
      typeof r["id"] !== "string" ||
      typeof r["time"] !== "number" ||
      typeof r["domain"] !== "string" ||
      typeof r["client"] !== "string" ||
      (r["status"] !== "blocked" && r["status"] !== "allowed")
    ) {
      return undefined;
    }
    const ps = r["piholeStatus"];
    return {
      id: r["id"],
      time: r["time"],
      domain: r["domain"],
      client: r["client"],
      status: r["status"],
      piholeStatus: typeof ps === "string" ? ps : null,
    };
  } catch {
    return undefined;
  }
}

/** Reads every valid record from a capture file. A missing file gives an empty list. */
export function readCaptureFile(filePath: string): CaptureRecord[] {
  if (!existsSync(filePath)) return [];
  const out: CaptureRecord[] = [];
  for (const line of readFileSync(filePath, "utf-8").split("\n")) {
    if (line.trim() === "") continue;
    const rec = parseCaptureLine(line);
    if (rec) out.push(rec);
  }
  return out;
}

export class CaptureWriter {
  private readonly seen = new Set<string>();
  private needsLeadingNewline = false;

  constructor(private readonly filePath: string) {
    if (!existsSync(filePath)) return;
    const text = readFileSync(filePath, "utf-8");
    for (const line of text.split("\n")) {
      if (line.trim() === "") continue;
      const rec = parseCaptureLine(line);
      if (rec) this.seen.add(rec.id);
    }
    // A crash mid-write can leave a partial last line. Start the next record on a new line.
    this.needsLeadingNewline = text.length > 0 && !text.endsWith("\n");
  }

  /** Total records in the capture file (existing plus written this run). */
  get total(): number {
    return this.seen.size;
  }

  /**
   * Appends events whose id has not been captured before. Returns the number written.
   * Duplicates inside one batch are also skipped.
   */
  append(items: ReadonlyArray<{ event: QueryEvent; piholeStatus: string | null }>): number {
    const lines: string[] = [];
    for (const { event, piholeStatus } of items) {
      if (this.seen.has(event.id)) continue;
      this.seen.add(event.id);
      const rec: CaptureRecord = { ...event, piholeStatus };
      lines.push(JSON.stringify(rec));
    }
    if (lines.length === 0) return 0;
    mkdirSync(dirname(this.filePath), { recursive: true });
    const prefix = this.needsLeadingNewline ? "\n" : "";
    appendFileSync(this.filePath, prefix + lines.join("\n") + "\n", "utf-8");
    this.needsLeadingNewline = false;
    return lines.length;
  }
}

/**
 * Builds the once-a-minute capture summary line without timers. The caller
 * passes the clock in, so tests can drive it with fixed times.
 */
export class MinuteSummary {
  private windowStart: number;
  private written = 0;

  constructor(
    startMs: number,
    private readonly windowMs = 60_000,
  ) {
    this.windowStart = startMs;
  }

  /** Adds records written since the last call. */
  add(count: number): void {
    this.written += count;
  }

  /** Returns the summary line when a full window has passed, else undefined. Resets the window. */
  tick(nowMs: number, total: number): string | undefined {
    if (nowMs - this.windowStart < this.windowMs) return undefined;
    const line = `[capture] last minute: ${this.written} new, ${total} total`;
    this.written = 0;
    this.windowStart = nowMs;
    return line;
  }
}

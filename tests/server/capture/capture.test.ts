/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fc from "fast-check";
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CaptureWriter, readCaptureFile } from "../../../src/server/capture/capture.js";
import type { QueryEvent } from "../../../src/server/types.js";

const item = (
  id: string,
  status: "blocked" | "allowed" = "blocked",
  piholeStatus: string | null = "GRAVITY",
) => ({
  event: {
    id,
    time: 1_700_000_000_000,
    domain: "ads.example.com",
    client: "c",
    status,
  } as QueryEvent,
  piholeStatus,
});

let dir: string;
let file: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "zwacs-cap-"));
  file = join(dir, "nested", "capture.jsonl");
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("CaptureWriter", () => {
  it("writes QueryEvent fields plus the raw status and creates the directory", () => {
    new CaptureWriter(file).append([
      item("1", "blocked", "GRAVITY"),
      item("2", "allowed", "FORWARDED"),
    ]);
    const recs = readCaptureFile(file);
    expect(recs).toHaveLength(2);
    expect(recs[0]).toEqual({ ...item("1").event, piholeStatus: "GRAVITY" });
    expect(recs[1]?.piholeStatus).toBe("FORWARDED");
  });

  it("skips ids already captured across polls and restarts", () => {
    const w = new CaptureWriter(file);
    expect(w.append([item("1"), item("1"), item("2")])).toBe(2);
    expect(w.append([item("2"), item("3")])).toBe(1);
    const w2 = new CaptureWriter(file);
    expect(w2.append([item("1"), item("3"), item("4")])).toBe(1);
    expect(readCaptureFile(file).map((r) => r.id)).toEqual(["1", "2", "3", "4"]);
  });

  it("recovers from a partial last line", () => {
    new CaptureWriter(file).append([item("1")]);
    writeFileSync(file, readFileSync(file, "utf-8") + '{"id":"2","ti');
    new CaptureWriter(file).append([item("3")]);
    expect(readCaptureFile(file).map((r) => r.id)).toEqual(["1", "3"]);
  });

  it("property: no duplicate ids for any event sequence and restart points", () => {
    fc.assert(
      fc.property(
        fc.array(fc.array(fc.integer({ min: 0, max: 20 }), { maxLength: 8 }), { maxLength: 8 }),
        fc.array(fc.boolean(), { maxLength: 8 }),
        (batches, restarts) => {
          rmSync(join(dir, "nested"), { recursive: true, force: true });
          let w = new CaptureWriter(file);
          batches.forEach((b, i) => {
            if (restarts[i]) w = new CaptureWriter(file);
            w.append(b.map((n) => item(String(n))));
          });
          const ids = readCaptureFile(file).map((r) => r.id);
          expect(new Set(ids).size).toBe(ids.length);
          expect(new Set(ids)).toEqual(new Set(batches.flat().map(String)));
        },
      ),
      { numRuns: 50 },
    );
  });
});

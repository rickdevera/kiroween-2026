/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as fc from "fast-check";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const mockList = vi.fn();
vi.mock("pihole-js", () => ({
  default: vi.fn(() => ({ auth: {}, queries: { list: mockList } })),
}));

import { backfill } from "../../../src/server/capture/backfill.js";
import { CaptureWriter, readCaptureFile } from "../../../src/server/capture/capture.js";
import { PiholeQueryClient } from "../../../src/server/pihole/client.js";

const entry = (id: number, status = "GRAVITY") => ({
  id,
  time: 1_700_000_000 + id,
  type: "A",
  domain: `d${id}.example.com`,
  cname: null,
  status,
  client: { ip: "10.0.0.2", name: null },
  dnssec: null,
  reply: { type: "IP", time: 0 },
  list_id: null,
  upstream: null,
});

/** Mock Pi-hole history: honours `start` and `length` over a fixed list of ids. */
function serve(ids: number[]) {
  mockList.mockImplementation(async (o: { start?: number; length?: number }) => {
    const s = o.start ?? 0;
    const page = ids.slice(s, s + (o.length ?? 100));
    return { queries: page.map((i) => entry(i)), recordsFiltered: ids.length, cursor: 0 };
  });
}

let dir: string;
let file: string;
const client = () => new PiholeQueryClient({ baseUrl: "http://pi.hole", password: "x" });
beforeEach(() => {
  mockList.mockReset();
  dir = mkdtempSync(join(tmpdir(), "zwacs-bf-"));
  file = join(dir, "capture.jsonl");
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("backfill", () => {
  it("pages until the window is covered and writes the capture record shape", async () => {
    serve([1, 2, 3, 4, 5]);
    const now = 1_700_100_000_000;
    const res = await backfill(client(), new CaptureWriter(file), 2, now, 2);
    expect(res).toEqual({ ok: true, value: { fetched: 5, new: 5, skipped: 0, total: 5 } });
    expect(mockList.mock.calls.map((c) => c[0].start)).toEqual([0, 2, 4]);
    const first = mockList.mock.calls[0]![0];
    expect(first.until).toBe(now / 1000);
    expect(first.from).toBe((now - 2 * 3_600_000) / 1000);
    expect(readCaptureFile(file)[0]).toMatchObject({
      id: "1",
      status: "blocked",
      piholeStatus: "GRAVITY",
    });
  });

  it("stops after an exact-multiple last page when recordsFiltered is reached", async () => {
    serve([1, 2, 3, 4]);
    const res = await backfill(client(), new CaptureWriter(file), 1, Date.now(), 2);
    expect(res.ok && res.value.fetched).toBe(4);
    expect(mockList).toHaveBeenCalledTimes(2);
  });

  it("skips ids already captured and a re-run adds nothing", async () => {
    serve([1, 2, 3]);
    new CaptureWriter(file).append([
      {
        event: {
          id: "2",
          time: 1,
          domain: "d2.example.com",
          client: "10.0.0.2",
          status: "blocked",
        },
        piholeStatus: "GRAVITY",
      },
    ]);
    const a = await backfill(client(), new CaptureWriter(file), 1, Date.now(), 10);
    expect(a).toEqual({ ok: true, value: { fetched: 3, new: 2, skipped: 1, total: 3 } });
    const b = await backfill(client(), new CaptureWriter(file), 1, Date.now(), 10);
    expect(b).toEqual({ ok: true, value: { fetched: 3, new: 0, skipped: 3, total: 3 } });
  });

  it("returns the error when a page fails", async () => {
    mockList.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    const res = await backfill(client(), new CaptureWriter(file), 1, Date.now());
    expect(res.ok).toBe(false);
  });

  it("property: backfill plus live capture never writes a duplicate id", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(fc.integer({ min: 0, max: 40 }), { maxLength: 30 }),
        fc.array(fc.integer({ min: 0, max: 40 }), { maxLength: 30 }),
        fc.integer({ min: 1, max: 7 }),
        fc.boolean(),
        async (hist, live, pageSize, liveFirst) => {
          rmSync(file, { force: true });
          serve(hist);
          const liveItems = live.map((n) => ({
            event: {
              id: String(n),
              time: 1,
              domain: "x.example.com",
              client: "c",
              status: "allowed" as const,
            },
            piholeStatus: "FORWARDED",
          }));
          if (liveFirst) new CaptureWriter(file).append(liveItems);
          await backfill(client(), new CaptureWriter(file), 1, Date.now(), pageSize);
          if (!liveFirst) new CaptureWriter(file).append(liveItems);
          await backfill(client(), new CaptureWriter(file), 1, Date.now(), pageSize);
          const ids = readCaptureFile(file).map((r) => r.id);
          expect(new Set(ids).size).toBe(ids.length);
          expect(new Set(ids)).toEqual(new Set([...hist, ...live].map(String)));
        },
      ),
      { numRuns: 50 },
    );
  });
});

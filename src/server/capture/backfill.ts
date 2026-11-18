/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Backfill: pull Pi-hole query history for a time window and write it through
 * the same CaptureWriter that live capture uses, so record shape, status
 * classification and id dedupe are identical. The only network call is to the
 * configured Pi-hole host.
 */
import type { Result } from "../types.js";
import type { RawQueryEvent } from "../pihole/client.js";
import type { CaptureWriter } from "./capture.js";

/** The part of PiholeQueryClient that backfill needs. */
export interface HistorySource {
  pageRaw(
    fromMs: number,
    untilMs: number,
    start: number,
    length: number,
  ): Promise<Result<{ items: RawQueryEvent[]; recordsFiltered: number | undefined }>>;
}

export interface BackfillStats {
  fetched: number;
  new: number;
  skipped: number;
  total: number;
}

export const BACKFILL_PAGE_SIZE = 500;

/**
 * Pages through [nowMs - hours, nowMs] until the window is covered.
 * Stops on an empty page, a short page, or when the offset reaches recordsFiltered.
 * `until` is fixed at the start, so queries arriving during the run do not shift pages.
 */
export async function backfill(
  source: HistorySource,
  writer: CaptureWriter,
  hours: number,
  nowMs: number,
  pageSize = BACKFILL_PAGE_SIZE,
): Promise<Result<BackfillStats>> {
  const fromMs = nowMs - hours * 3_600_000;
  let start = 0;
  let fetched = 0;
  let written = 0;
  for (;;) {
    const page = await source.pageRaw(fromMs, nowMs, start, pageSize);
    if (!page.ok) return page;
    const { items, recordsFiltered } = page.value;
    if (items.length === 0) break;
    fetched += items.length;
    written += writer.append(items);
    start += items.length;
    if (items.length < pageSize) break;
    if (recordsFiltered !== undefined && start >= recordsFiltered) break;
  }
  return {
    ok: true,
    value: { fetched, new: written, skipped: fetched - written, total: writer.total },
  };
}

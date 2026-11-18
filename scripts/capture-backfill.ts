#!/usr/bin/env tsx
/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Pulls Pi-hole query history into the capture file.
 *
 * Run: npm run capture:backfill -- --hours 24
 *
 * Credentials come from PIHOLE_URL and PIHOLE_PASSWORD (loaded from .env by the
 * npm script). Prints one final line and nothing per record.
 */
import { backfill } from "../src/server/capture/backfill.js";
import { CaptureWriter, DEFAULT_CAPTURE_PATH } from "../src/server/capture/capture.js";
import {
  PiholeQueryClient,
  isSeatsExceeded,
  SEATS_EXCEEDED_HINT,
} from "../src/server/pihole/client.js";

function parseHours(argv: string[]): number | undefined {
  const i = argv.indexOf("--hours");
  const raw = i >= 0 ? argv[i + 1] : undefined;
  const n = raw === undefined ? NaN : Number(raw);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

const hours = parseHours(process.argv.slice(2));
if (hours === undefined) {
  console.error("Usage: npm run capture:backfill -- --hours N   (N > 0)");
  process.exit(1);
}
const url = process.env["PIHOLE_URL"];
const password = process.env["PIHOLE_PASSWORD"];
if (!url || !password) {
  console.error("PIHOLE_URL and PIHOLE_PASSWORD must be set (see .env.example).");
  process.exit(1);
}

const client = new PiholeQueryClient({ baseUrl: url, password });
let exitCode = 0;
try {
  const auth = await client.checkAuth();
  if (!auth.ok) {
    console.error(`Pi-hole auth failed: ${auth.error.message}`);
    if (isSeatsExceeded(auth.error)) console.error(SEATS_EXCEEDED_HINT);
    exitCode = 1;
  } else {
    const res = await backfill(client, new CaptureWriter(DEFAULT_CAPTURE_PATH), hours, Date.now());
    if (!res.ok) {
      console.error(`Backfill failed: ${res.error.message}`);
      if (isSeatsExceeded(res.error)) console.error(SEATS_EXCEEDED_HINT);
      exitCode = 1;
    } else {
      const s = res.value;
      console.log(
        `[backfill] fetched ${s.fetched}, new ${s.new}, skipped ${s.skipped}, total ${s.total}`,
      );
    }
  }
} catch (err) {
  console.error(`Backfill failed: ${err instanceof Error ? err.message : String(err)}`);
  exitCode = 1;
} finally {
  await client.logout();
}
process.exit(exitCode);

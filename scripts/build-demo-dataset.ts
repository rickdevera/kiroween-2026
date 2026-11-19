#!/usr/bin/env tsx
/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Builds the sanitized demo dataset from a local capture file (R2, R2.6).
 *
 * Run: npm run build:demo-dataset [-- <capture.jsonl> [<output.json>] [--list]]
 *
 * Defaults: capture data/capture/capture.jsonl, output data/demo-dataset.json.
 * Keeps blocked queries whose registrable domain is in the origin dataset
 * (data/origins.json), as domain plus time offset only. Prints counts by drop
 * reason. With --list it also prints the distinct kept domains for review.
 * Never prints capture lines, clients, or ids.
 *
 * Local only. No network call. A queried domain never leaves this process.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DEFAULT_CAPTURE_PATH, readCaptureFile } from "../src/server/capture/capture.js";
import { sanitizeCapture } from "../src/server/capture/sanitize.js";
import { loadDataset, makeMapper } from "../src/server/mapper/mapper.js";
import { normalizeDomain } from "../src/server/normalizer/normalize.js";
const args = process.argv.slice(2);
const list = args.includes("--list");
const paths = args.filter((a) => !a.startsWith("--"));
const file = paths[0] ? resolve(paths[0]) : DEFAULT_CAPTURE_PATH;
const out = paths[1] ? resolve(paths[1]) : resolve("data/demo-dataset.json");
if (!existsSync(file)) {
  console.error(`No capture file at ${file}.`);
  process.exit(1);
}
const dataPath = resolve("data/origins.json");
const haveData = existsSync(dataPath);
if (!haveData) {
  console.error(
    "data/origins.json not found; using origins.json.example. Almost every domain will be dropped.",
  );
}
const map = makeMapper(loadDataset(haveData ? dataPath : resolve("data/origins.json.example")));
const { dataset, stats } = sanitizeCapture(
  readCaptureFile(file),
  normalizeDomain,
  (d) => map(d).confidence === "known",
);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(dataset) + "\n", "utf-8");
const distinct = [...new Set(dataset.events.map((e) => e.domain))].sort();
console.log(`Wrote ${out}`);
console.log(
  `input ${stats.input}, kept ${stats.kept} (${distinct.length} distinct domains), ` +
    `dropped: allowed ${stats.droppedAllowed}, not blocked ${stats.droppedNotBlocked}, ` +
    `local/IP ${stats.droppedLocalOrIp}, not on allow-list ${stats.droppedNotAllowListed}`,
);
if (list) for (const d of distinct) console.log(d);

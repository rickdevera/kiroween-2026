#!/usr/bin/env tsx
/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Prints statistics for the capture file written by capture mode.
 *
 * Run: npm run capture:summary [-- path/to/capture.jsonl]
 *
 * Local only. The origin mapper is an in-memory lookup, so no domain leaves
 * this process.
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { DEFAULT_CAPTURE_PATH, readCaptureFile } from "../src/server/capture/capture.js";
import { formatSummary, summarize } from "../src/server/capture/summary.js";
import { loadDataset, makeMapper } from "../src/server/mapper/mapper.js";
import { normalizeDomain } from "../src/server/normalizer/normalize.js";

const file = process.argv[2] ? resolve(process.argv[2]) : DEFAULT_CAPTURE_PATH;
if (!existsSync(file)) {
  console.error(`No capture file at ${file}. Start the server with CAPTURE_MODE=true first.`);
  process.exit(1);
}

const dataPath = resolve("data/origins.json");
const haveData = existsSync(dataPath);
if (!haveData) {
  console.error("data/origins.json not found; using origins.json.example. Coverage will be low.");
}
const map = makeMapper(loadDataset(haveData ? dataPath : resolve("data/origins.json.example")));

const records = readCaptureFile(file);
console.log(
  formatSummary(summarize(records, normalizeDomain, (d) => map(d).confidence === "known")),
);

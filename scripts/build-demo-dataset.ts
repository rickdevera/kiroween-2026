#!/usr/bin/env tsx
/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Builds the sanitized demo dataset from a local capture file (R2.6, R2.13).
 *
 * Run: npm run build:demo-dataset [-- <capture.jsonl> [<output.json>]]
 *
 * Defaults: capture data/capture/capture.jsonl, output data/demo-dataset.json.
 * Keeps every event except local-name and IP lookups, with its offset and real
 * status. Blocked events keep their registrable domain only when it is in the
 * origin dataset (data/origins.json); every other kept event gets a numbered
 * `.invalid` placeholder. Writes `startTime`, the epoch ms of the first kept
 * event. Prints counts and that start time only. Never prints capture lines,
 * domains, clients, or ids.
 *
 * Local only. No network call. A queried domain never leaves this process.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { DEFAULT_CAPTURE_PATH, readCaptureFile } from "../src/server/capture/capture.js";
import { sanitizeCapture, type SanitizeStats } from "../src/server/capture/sanitize.js";
import { loadDataset, makeMapper } from "../src/server/mapper/mapper.js";
import { normalizeDomain } from "../src/server/normalizer/normalize.js";

export interface BuildOptions {
  capturePath: string;
  outPath: string;
  /** Origin dataset used as the allow-list. */
  originsPath: string;
}

export interface BuildResult {
  stats: SanitizeStats;
  bytes: number;
  /** Epoch ms of the first kept event; undefined when no event is kept. */
  startTime: number | undefined;
}

/** Reads the capture, writes the sanitized dataset, and returns counts and the file size. */
export function buildDemoDataset(o: BuildOptions): BuildResult {
  const map = makeMapper(loadDataset(o.originsPath));
  const { dataset, stats } = sanitizeCapture(
    readCaptureFile(o.capturePath),
    normalizeDomain,
    (d) => map(d).confidence === "known",
  );
  const text = JSON.stringify(dataset) + "\n";
  mkdirSync(dirname(o.outPath), { recursive: true });
  writeFileSync(o.outPath, text, "utf-8");
  return { stats, bytes: Buffer.byteLength(text, "utf-8"), startTime: dataset.startTime };
}

/** The lines the script prints. Counts, the start time and the output path only. */
export function summaryLines(outPath: string, r: BuildResult): string[] {
  const s = r.stats;
  const rate = s.kept === 0 ? 0 : (s.keptBlocked / s.kept) * 100;
  return [
    `Wrote ${outPath} (${r.bytes} bytes)`,
    `input ${s.input}, kept ${s.kept}, dropped local/IP ${s.droppedLocalOrIp}`,
    `kept blocked ${s.keptBlocked} (real allow-listed ${s.keptBlockedReal}, ` +
      `placeholder ${s.keptBlockedPlaceholder}), kept allowed ${s.keptAllowed} (all placeholder)`,
    `block rate ${rate.toFixed(2)}%`,
    r.startTime === undefined
      ? "startTime none (no kept event)"
      : `startTime ${r.startTime} (${new Date(r.startTime).toISOString()})`,
  ];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const paths = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const capturePath = paths[0] ? resolve(paths[0]) : DEFAULT_CAPTURE_PATH;
  const outPath = paths[1] ? resolve(paths[1]) : resolve("data/demo-dataset.json");
  if (!existsSync(capturePath)) {
    console.error(`No capture file at ${capturePath}.`);
    process.exit(1);
  }
  const dataPath = resolve("data/origins.json");
  const haveData = existsSync(dataPath);
  if (!haveData) {
    console.error(
      "data/origins.json not found; using origins.json.example. " +
        "Almost every blocked domain will become a placeholder.",
    );
  }
  const result = buildDemoDataset({
    capturePath,
    outPath,
    originsPath: haveData ? dataPath : resolve("data/origins.json.example"),
  });
  for (const line of summaryLines(outPath, result)) console.log(line);
}

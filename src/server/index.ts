/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */

/**
 * Backend entry point.
 *
 * Instantiates one data source (live Pi-hole, demo or replay), logs its events to stdout, and
 * feeds them to the SSE event stream and HTTP server (PORT, default 3000).
 */

import { PiholeQueryClient, isSeatsExceeded, SEATS_EXCEEDED_HINT } from "./pihole/client.js";
import { registerShutdown } from "./pihole/shutdown.js";
import { DemoSource } from "./demo/source.js";
import {
  DEFAULT_DEMO_DATASET_PATH,
  ReplayFileError,
  ReplaySource,
  loadDatasetEvents,
  loadReplayEvents,
  readReplayEnv,
  type ReplaySourceOptions,
} from "./demo/replay.js";
import { createEventStream, createEmitterSource, withMode } from "./stream/eventStream.js";
import { CaptureWriter, DEFAULT_CAPTURE_PATH, MinuteSummary } from "./capture/capture.js";
import { loadDefaultDataset } from "./mapper/mapper.js";

const PIHOLE_URL = process.env["PIHOLE_URL"] ?? "";
const PIHOLE_PASSWORD = process.env["PIHOLE_PASSWORD"] ?? "";
const DEMO_MODE = process.env["DEMO_MODE"] === "true";

// Load the origin dataset at startup in every mode, so its one line prints now (R3.7).
loadDefaultDataset();

const REPLAY_FILE = process.env["REPLAY_FILE"] ?? "";
/** REPLAY_SPEED, REPLAY_MAX_GAP_MS, REPLAY_START_MS. Bad values log one line each (R2.9-R2.11). */
function replayOptions(): ReplaySourceOptions {
  const env = readReplayEnv();
  for (const line of env.errors) console.error(line);
  const options: ReplaySourceOptions = { speed: env.speed, startMs: env.startMs, loop: true };
  if (env.maxGapMs !== undefined) options.maxGapMs = env.maxGapMs;
  return options;
}
/** One startup line for a replay: source, event count and the options in effect. */
function replayLine(
  tag: string,
  what: string,
  replay: ReplaySource,
  o: ReplaySourceOptions,
): string {
  const cap = o.maxGapMs === undefined ? "no gap cap" : `gap cap ${o.maxGapMs} ms`;
  return (
    `[${tag}] Replaying ${what}: ${replay.count} events at ${replay.speed}x, ` +
    `start ${o.startMs ?? 0} ms, ${cap}, looping.`
  );
}
if (REPLAY_FILE) {
  // Replay never writes capture data and never falls back to synthetic events.
  let events;
  try {
    events = loadReplayEvents(REPLAY_FILE);
  } catch (err) {
    console.error(
      "[replay]",
      err instanceof ReplayFileError ? err.message : `Cannot read ${REPLAY_FILE}`,
    );
    process.exit(1);
  }
  const options = replayOptions();
  const replay = new ReplaySource(events, options);
  console.warn(replayLine("replay", REPLAY_FILE, replay, options));
  replay.onEvent((event) => {
    console.warn("[replay]", JSON.stringify(event));
  });
  createEventStream(withMode("replay", replay, replay.speed, () => replay.currentPassShiftMs));
  replay.start();
} else if (DEMO_MODE || !PIHOLE_URL) {
  console.warn("[server] Starting in DEMO MODE — no Pi-hole configured.");
  // Demo mode replays the bundled sanitized dataset (R2.1). The synthetic generator is the
  // fallback only when the dataset is missing.
  const datasetEvents = loadDatasetEvents();
  if (datasetEvents) {
    const options = replayOptions();
    const replay = new ReplaySource(datasetEvents, options);
    console.warn(replayLine("demo", DEFAULT_DEMO_DATASET_PATH, replay, options));
    replay.onEvent((event) => {
      console.warn("[demo]", JSON.stringify(event));
    });
    createEventStream(withMode("demo", replay, replay.speed, () => replay.currentPassShiftMs));
    replay.start();
  } else {
    console.warn(
      `[demo] No usable dataset at ${DEFAULT_DEMO_DATASET_PATH}; using the synthetic generator.`,
    );
    const demo = new DemoSource({ intervalMs: 1000 });
    demo.onEvent((event) => {
      console.warn("[demo]", JSON.stringify(event));
    });
    createEventStream(withMode("demo", demo));
    demo.start();
  }
} else {
  const client = new PiholeQueryClient({
    baseUrl: PIHOLE_URL,
    password: PIHOLE_PASSWORD,
  });

  registerShutdown(client, process, (code) => process.exit(code));
  const authResult = await client.checkAuth();
  if (!authResult.ok) {
    console.error("[server] Pi-hole auth failed:", authResult.error.message);
    if (isSeatsExceeded(authResult.error)) console.error("[server]", SEATS_EXCEEDED_HINT);
    process.exit(1);
  }

  console.warn("[server] Pi-hole auth OK. Starting poll loop.");
  const liveSource = createEmitterSource("live");
  createEventStream(liveSource);
  // Capture mode is live-only. Demo mode never reaches this branch.
  const capture =
    process.env["CAPTURE_MODE"] === "true" ? new CaptureWriter(DEFAULT_CAPTURE_PATH) : undefined;
  if (capture) console.warn(`[server] Capture mode on: ${DEFAULT_CAPTURE_PATH}`);
  const summary = capture ? new MinuteSummary(Date.now()) : undefined;
  let seatsHintShown = false;
  let cursor = Date.now() - 60_000; // start from 1 minute ago

  setInterval(async () => {
    const result = await client.pollRawSince(cursor);
    if (!result.ok) {
      console.error("[server] Poll error:", result.error.message);
      if (isSeatsExceeded(result.error) && !seatsHintShown) {
        console.error("[server]", SEATS_EXCEEDED_HINT);
        seatsHintShown = true;
      }
      return;
    }
    try {
      if (capture) summary?.add(capture.append(result.value));
    } catch (err) {
      console.error("[server] Capture write failed:", err instanceof Error ? err.message : err);
    }
    for (const { event } of result.value) {
      // With capture on, the per-minute summary replaces the per-event lines.
      if (!capture) console.warn("[live]", JSON.stringify(event));
      liveSource.emit(event);
      cursor = Math.max(cursor, event.time + 1);
    }
    seatsHintShown = false;
    if (capture) {
      const line = summary?.tick(Date.now(), capture.total);
      if (line) console.warn(line);
    }
  }, 5_000);
}

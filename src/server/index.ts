/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */

/**
 * Backend entry point.
 *
 * Picks one data source at startup (R2.1): REPLAY_FILE, else live Pi-hole when PIHOLE_URL is
 * set, else the bundled dataset, else the synthetic fallback. Logs its events to stdout and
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
import { selectSource, sourceMode, sourceSendsSpeed } from "./demo/select.js";
import { createEventStream, createEmitterSource, withMode } from "./stream/eventStream.js";
import { CaptureWriter, DEFAULT_CAPTURE_PATH, MinuteSummary } from "./capture/capture.js";
import { loadDefaultDataset } from "./mapper/mapper.js";

const PIHOLE_URL = process.env["PIHOLE_URL"] ?? "";
const PIHOLE_PASSWORD = process.env["PIHOLE_PASSWORD"] ?? "";

// Load the origin dataset at startup in every mode, so its one line prints now (R3.7).
loadDefaultDataset();

const REPLAY_FILE = process.env["REPLAY_FILE"] ?? "";
// The bundled dataset is read only when neither REPLAY_FILE nor PIHOLE_URL is set.
const datasetEvents = !REPLAY_FILE && !PIHOLE_URL ? loadDatasetEvents() : undefined;
const SOURCE = selectSource({
  replayFile: REPLAY_FILE,
  piholeUrl: PIHOLE_URL,
  datasetLoaded: datasetEvents !== undefined,
});
const MODE = sourceMode(SOURCE);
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
if (SOURCE === "file") {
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
  const speed = sourceSendsSpeed(SOURCE) ? replay.speed : undefined;
  createEventStream(withMode(MODE, replay, speed, () => replay.currentPassShiftMs));
  replay.start();
} else if (SOURCE === "dataset" && datasetEvents) {
  // No REPLAY_FILE and no PIHOLE_URL: replay the bundled sanitized dataset (R2.1), labelled
  // REPLAY on the board (R2.2), with the speed on each event (R2.7).
  console.warn("[replay] Starting replay of the bundled dataset; no Pi-hole configured.");
  const options = replayOptions();
  const replay = new ReplaySource(datasetEvents, options);
  console.warn(replayLine("replay", DEFAULT_DEMO_DATASET_PATH, replay, options));
  replay.onEvent((event) => {
    console.warn("[replay]", JSON.stringify(event));
  });
  const speed = sourceSendsSpeed(SOURCE) ? replay.speed : undefined;
  createEventStream(withMode(MODE, replay, speed, () => replay.currentPassShiftMs));
  replay.start();
} else if (SOURCE === "synthetic") {
  // The bundled dataset is missing or unreadable: the synthetic generator, also labelled
  // REPLAY. It carries no speed, so the browser keeps the wall clock (R2.1, R2.7, R2.8).
  console.warn(
    "[replay] Starting replay of the synthetic fallback; no Pi-hole configured and " +
      `no usable dataset at ${DEFAULT_DEMO_DATASET_PATH}.`,
  );
  const synthetic = new DemoSource({ intervalMs: 1000 });
  synthetic.onEvent((event) => {
    console.warn("[replay]", JSON.stringify(event));
  });
  createEventStream(withMode(MODE, synthetic));
  synthetic.start();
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
  // Capture mode is live-only. No replay source reaches this branch.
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

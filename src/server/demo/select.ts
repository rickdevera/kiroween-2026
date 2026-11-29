/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
/**
 * Source rule, picked once at startup (R2.1). Pure: no env read, no file read, no network.
 *
 * 1. `REPLAY_FILE` set: replay that capture file.
 * 2. Else `PIHOLE_URL` set: live stream from Pi-hole.
 * 3. Else: replay the bundled dataset, or the synthetic generator when it did not load.
 *
 * An empty string counts as unset.
 */

/** Which source the server runs. */
export type SourceKind = "file" | "live" | "dataset" | "synthetic";

export interface SourceInputs {
  replayFile?: string | undefined;
  piholeUrl?: string | undefined;
  /** Whether the bundled dataset loaded with at least one event. */
  datasetLoaded: boolean;
}

export function selectSource({ replayFile, piholeUrl, datasetLoaded }: SourceInputs): SourceKind {
  if (replayFile) return "file";
  if (piholeUrl) return "live";
  return datasetLoaded ? "dataset" : "synthetic";
}

/** The stream mode for a source. Every source but live is a replay (R2.2). */
export function sourceMode(kind: SourceKind): "live" | "replay" {
  return kind === "live" ? "live" : "replay";
}

/** Whether the payload carries the replay speed: file replays only (R2.7). */
export function sourceSendsSpeed(kind: SourceKind): boolean {
  return kind === "file" || kind === "dataset";
}

/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Parses one SSE message from the backend stream into a board event plus the source mode.
 * The client declares its own shapes and does not import from src/server. Pure, no network.
 */
import type { BoardEvent } from "../board/types.js";

export type StreamMode = "live" | "demo" | "replay";

export interface StreamMessage {
  event: BoardEvent;
  mode: StreamMode;
  /** Original event timestamp (ms), when the payload carries a finite one. */
  time?: number;
  /** Replay multiplier. Present only for replay sources (R2.7); picks the status clock (R2.8). */
  speed?: number;
  /** Loop-pass time shift (ms) of a replay event after its first pass (R2.12). */
  passShiftMs?: number;
}

const MODES: ReadonlyArray<string> = ["live", "demo", "replay"];

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Returns undefined for anything that is not a well-formed payload. Never throws. */
export function parseStreamMessage(data: string): StreamMessage | undefined {
  let raw: unknown;
  try {
    raw = JSON.parse(data);
  } catch {
    return undefined;
  }
  if (!isRecord(raw)) return undefined;
  const { id, status, mode, origin, domain, client, time, speed, passShiftMs } = raw;
  if (typeof id !== "string") return undefined;
  if (status !== "blocked" && status !== "allowed") return undefined;
  if (typeof mode !== "string" || !MODES.includes(mode)) return undefined;
  if (!isRecord(origin)) return undefined;
  const { lat, lon, company, country } = origin;
  if (typeof lat !== "number" || !Number.isFinite(lat) || lat < -90 || lat > 90) return undefined;
  if (typeof lon !== "number" || !Number.isFinite(lon) || lon < -180 || lon > 180) return undefined;
  const event: BoardEvent = { id, status, origin: { lat, lon } };
  if (typeof domain === "string") event.domain = domain;
  if (typeof client === "string") event.client = client;
  if (typeof company === "string") event.company = company;
  if (typeof country === "string") event.country = country;
  const msg: StreamMessage = { event, mode: mode as StreamMode };
  if (typeof time === "number" && Number.isFinite(time)) msg.time = time;
  if (typeof speed === "number" && Number.isFinite(speed) && speed > 0) msg.speed = speed;
  if (typeof passShiftMs === "number" && Number.isFinite(passShiftMs) && passShiftMs > 0)
    msg.passShiftMs = passShiftMs;
  return msg;
}

/**
 * Text for the on-board source label. Live shows none (R2.2, R2.5). A replay speed above 1
 * shows beside the label, e.g. "DEMO MODE 20x" or "REPLAY 20x" (R2.7).
 */
export function modeLabel(mode: StreamMode, speed?: number): string | null {
  const base = mode === "demo" ? "DEMO MODE" : mode === "replay" ? "REPLAY" : null;
  if (base === null) return null;
  return speed !== undefined && speed > 1 ? `${base} ${speed}x` : base;
}

/** Backend stream URL: same host as the page, backend port 3000. */
export function streamUrl(loc: { protocol: string; hostname: string }): string {
  return `${loc.protocol}//${loc.hostname}:3000/events`;
}

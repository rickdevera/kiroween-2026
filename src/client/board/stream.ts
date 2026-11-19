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
  const { id, status, mode, origin, domain, client } = raw;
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
  return { event, mode: mode as StreamMode };
}

/** Text for the on-board source label. Live shows none (R2.2, R2.5). */
export function modeLabel(mode: StreamMode): string | null {
  if (mode === "demo") return "DEMO MODE";
  if (mode === "replay") return "REPLAY";
  return null;
}

/** Backend stream URL: same host as the page, backend port 3000. */
export function streamUrl(loc: { protocol: string; hostname: string }): string {
  return `${loc.protocol}//${loc.hostname}:3000/events`;
}

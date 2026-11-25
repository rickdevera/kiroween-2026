/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */

/**
 * SSE event stream (Component 4).
 *
 * Wraps any EventSource in an HTTP server that:
 *  - GET /events  — Server-Sent Events endpoint, one JSON payload per QueryEvent.
 *  - GET /health  — returns { ok: true } as JSON.
 *  - Sends a keep-alive ping comment every 15 seconds per client.
 *  - Sets CORS Access-Control-Allow-Origin: * on all responses.
 *
 * The SSE payload extends QueryEvent with:
 *  - origin: { country, lat, lon, company?, confidence } from mapDomain(normalizeDomain(event.domain))
 *  - mode: "live" | "demo" | "replay" forwarded from the source
 *  - speed: the replay multiplier, only when the source is a replay (R2.7)
 *  - passShiftMs: the loop-pass time shift of this event, only for a replay past its first pass,
 *    so the browser's replay clock can show the capture's own time (R2.12)
 */

import http from "node:http";
import type { QueryEvent, Origin } from "../types.js";
import { normalizeDomain } from "../normalizer/normalize.js";
import { mapDomain } from "../mapper/mapper.js";

// ---------------------------------------------------------------------------
// Public interfaces
// ---------------------------------------------------------------------------

/** Where the events come from. The browser shows DEMO MODE for "demo" and REPLAY for "replay". */
export type StreamMode = "live" | "demo" | "replay";

/** Minimal interface any event source must satisfy. */
export interface EventSource {
  /** Which kind of source this is. Forwarded on every payload. */
  readonly mode: StreamMode;
  /** Replay multiplier. Set only for replay sources (bundled dataset or capture file), R2.7. */
  readonly speed?: number;
  /** The loop-pass time shift of the event being emitted. Replay sources only (R2.12). */
  readonly passShiftMs?: () => number;
  /** Register a callback that is called for every new QueryEvent. */
  onEvent(cb: (event: QueryEvent) => void): void;
  /** Start the source. */
  start(): void;
}

/** The shape sent to the browser over SSE. */
export interface BoardPayload extends QueryEvent {
  origin: Origin;
  mode: StreamMode;
  /** Present only for replay sources (R2.7). The browser picks its status clock from it (R2.8). */
  speed?: number;
  /** Loop-pass time shift of this event (ms). Present only when above 0 (R2.12). */
  passShiftMs?: number;
}

// ---------------------------------------------------------------------------
// Source adapters
// ---------------------------------------------------------------------------

/** The part of DemoSource and ReplaySource the stream needs. */
interface Startable {
  onEvent(handler: (event: QueryEvent) => void): void;
  start(): void;
}

/**
 * Tag an existing source (demo or replay) with its mode. Pass `speed` and `passShiftMs` only
 * for a replay source; the synthetic generator passes neither (R2.7, R2.12).
 */
export function withMode(
  mode: StreamMode,
  source: Startable,
  speed?: number,
  passShiftMs?: () => number,
): EventSource {
  const tagged: EventSource = {
    mode,
    onEvent: (cb) => source.onEvent(cb),
    start: () => source.start(),
  };
  const withSpeed = speed === undefined ? tagged : { ...tagged, speed };
  return passShiftMs === undefined ? withSpeed : { ...withSpeed, passShiftMs };
}

/** A source fed by calling emit(). The live poll loop uses this with mode "live". */
export function createEmitterSource(
  mode: StreamMode,
): EventSource & { emit: (event: QueryEvent) => void } {
  const handlers: Array<(event: QueryEvent) => void> = [];
  return {
    mode,
    onEvent: (cb) => {
      handlers.push(cb);
    },
    start: () => undefined,
    emit: (event) => {
      for (const h of handlers) h(event);
    },
  };
}

// ---------------------------------------------------------------------------
// SSE helpers
// ---------------------------------------------------------------------------

const CORS_HEADERS: http.OutgoingHttpHeaders = {
  "Access-Control-Allow-Origin": "*",
};

function writeSSEHeaders(res: http.ServerResponse): void {
  res.writeHead(200, {
    ...CORS_HEADERS,
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
}

function sendSSEData(res: http.ServerResponse, payload: BoardPayload): void {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function sendSSEPing(res: http.ServerResponse): void {
  res.write(": ping\n\n");
}

// ---------------------------------------------------------------------------
// createEventStream
// ---------------------------------------------------------------------------

/**
 * Creates and returns an http.Server that serves SSE events from the given
 * source.  The server listens on process.env.PORT ?? 3000.
 *
 * Call server.listen() after this function returns if you need explicit
 * control, or rely on createEventStream to call server.listen() automatically.
 */
export function createEventStream(source: EventSource): http.Server {
  const port = Number(process.env["PORT"] ?? 3000);

  // Track all active SSE response objects so we can fan out events.
  const clients = new Set<http.ServerResponse>();

  // Fan out each event to every connected client.
  source.onEvent((event: QueryEvent) => {
    if (clients.size === 0) return;
    const payload: BoardPayload = {
      ...event,
      origin: mapDomain(normalizeDomain(event.domain)),
      mode: source.mode,
    };
    if (source.speed !== undefined) payload.speed = source.speed;
    const shift = source.passShiftMs?.();
    if (shift !== undefined && Number.isFinite(shift) && shift > 0) payload.passShiftMs = shift;
    for (const client of clients) {
      sendSSEData(client, payload);
    }
  });

  const server = http.createServer((req: http.IncomingMessage, res: http.ServerResponse) => {
    const url = req.url ?? "/";

    // ----- GET /health -----
    if (url === "/health") {
      res.writeHead(200, {
        ...CORS_HEADERS,
        "Content-Type": "application/json",
      });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    // ----- GET /events -----
    if (url === "/events") {
      writeSSEHeaders(res);
      // Flush headers to the client immediately so the browser/test can
      // read them without waiting for the first data write.
      res.flushHeaders();
      clients.add(res);

      // Keep-alive ping every 15 seconds.
      const ping = setInterval(() => {
        sendSSEPing(res);
      }, 15_000);

      // Clean up when the client disconnects.
      req.on("close", () => {
        clearInterval(ping);
        clients.delete(res);
      });

      return;
    }

    // ----- Catch-all 404 -----
    res.writeHead(404, { ...CORS_HEADERS, "Content-Type": "text/plain" });
    res.end("Not found");
  });

  server.listen(port, () => {
    console.warn(`[stream] HTTP server listening on port ${port}`);
  });

  return server;
}

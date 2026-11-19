/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */

/**
 * Tests for the SSE event stream (src/server/stream/eventStream.ts).
 *
 * Uses Node's built-in http module to exercise the HTTP server without a
 * browser test runner.  Each test allocates its own port (starting at 13580)
 * so there is no cross-test port-reuse race.
 */

import http from "node:http";
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { DemoSource } from "../../../src/server/demo/source.js";
import { ReplaySource } from "../../../src/server/demo/replay.js";
import {
  createEventStream,
  withMode,
  createEmitterSource,
} from "../../../src/server/stream/eventStream.js";
import type { EventSource, StreamMode } from "../../../src/server/stream/eventStream.js";
import type { QueryEvent } from "../../../src/server/types.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

let portCounter = 13580;

/** Allocate a unique port for this test. */
function nextPort(): number {
  return portCounter++;
}

/** Create a minimal stub EventSource. */
function makeSource(mode: StreamMode = "live"): EventSource & { emit: (e: QueryEvent) => void } {
  const handlers: Array<(e: QueryEvent) => void> = [];
  return {
    mode,
    onEvent(cb) {
      handlers.push(cb);
    },
    start() {
      /* no-op */
    },
    emit(e) {
      for (const h of handlers) h(e);
    },
  };
}

/** Start the event stream server on a specific port. */
function startServer(source: EventSource, port: number): http.Server {
  process.env["PORT"] = String(port);
  return createEventStream(source);
}

/** Wait until the server is listening. */
function waitListening(s: http.Server): Promise<void> {
  return new Promise((resolve) => {
    if (s.listening) {
      resolve();
      return;
    }
    s.once("listening", resolve);
  });
}

/** Close server and all open connections, then wait for it to finish. */
function closeServer(s: http.Server): Promise<void> {
  return new Promise((resolve) => {
    // closeAllConnections() is available in Node 18.2+ and forcibly closes
    // any lingering SSE connections that would otherwise keep the server open.
    if (typeof (s as { closeAllConnections?: () => void }).closeAllConnections === "function") {
      (s as { closeAllConnections: () => void }).closeAllConnections();
    }
    s.close(() => resolve());
  });
}

/**
 * Read only the response headers from an SSE endpoint without consuming the
 * body (which never ends).  Resolves with the IncomingMessage so callers can
 * inspect status code and headers.
 */
function getSSEHeaders(port: number): Promise<http.IncomingMessage> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { hostname: "localhost", port, path: "/events", method: "GET" },
      (res) => {
        // Resolve immediately with the headers — don't wait for the body.
        resolve(res);
        // Drain and discard the body so the socket does not back-pressure.
        // The test's finally block calls closeAllConnections() on the server,
        // which forcibly terminates the socket.
        res.resume();
      },
    );
    req.on("error", (err) => {
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== "ECONNRESET" && code !== "ERR_STREAM_DESTROYED") {
        reject(err);
      }
    });
    req.end();
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("GET /health", () => {
  it("returns 200 and { ok: true }", async () => {
    const port = nextPort();
    const source = makeSource();
    const s = startServer(source, port);
    await waitListening(s);

    try {
      const res = await fetch(`http://localhost:${port}/health`);
      expect(res.status).toBe(200);
      const body = (await res.json()) as unknown;
      expect(body).toEqual({ ok: true });
    } finally {
      await closeServer(s);
    }
  });
});

describe("GET /events", () => {
  it("returns 200 with Content-Type text/event-stream", async () => {
    const port = nextPort();
    const source = makeSource();
    const s = startServer(source, port);
    await waitListening(s);

    try {
      const res = await getSSEHeaders(port);
      expect(res.statusCode).toBe(200);
      const ct = res.headers["content-type"] ?? "";
      expect(ct).toMatch(/text\/event-stream/);
    } finally {
      await closeServer(s);
    }
  });

  it("includes CORS header Access-Control-Allow-Origin: * on /events", async () => {
    const port = nextPort();
    const source = makeSource();
    const s = startServer(source, port);
    await waitListening(s);

    try {
      const res = await getSSEHeaders(port);
      expect(res.headers["access-control-allow-origin"]).toBe("*");
    } finally {
      await closeServer(s);
    }
  });

  it("forwards an emitted event as a data: <JSON> SSE line", async () => {
    const port = nextPort();
    const source = makeSource("demo");
    const s = startServer(source, port);
    await waitListening(s);

    const event: QueryEvent = {
      id: "test-1",
      time: 1_700_000_000_000,
      domain: "doubleclick.net",
      client: "192.168.1.10",
      status: "blocked",
    };

    try {
      // Collect the first data chunk from the SSE stream.
      const received = await new Promise<string>((resolve, reject) => {
        const req = http.request(
          { hostname: "localhost", port, path: "/events", method: "GET" },
          (res) => {
            res.once("data", (chunk: Buffer) => {
              req.destroy();
              resolve(chunk.toString());
            });
            res.once("error", (err) => {
              const code = (err as NodeJS.ErrnoException).code;
              if (code !== "ECONNRESET" && code !== "ERR_STREAM_DESTROYED") {
                reject(err);
              }
            });
          },
        );
        req.on("error", (err) => {
          const code = (err as NodeJS.ErrnoException).code;
          if (code !== "ECONNRESET" && code !== "ERR_STREAM_DESTROYED") {
            reject(err);
          }
        });
        req.end();

        // Emit after a short delay to ensure the SSE client is registered.
        setTimeout(() => {
          source.emit(event);
        }, 50);
      });

      // The SSE line must start with "data: " and contain valid JSON.
      expect(received).toMatch(/^data: /);
      const jsonPart = received.replace(/^data: /, "").split("\n")[0] ?? "";
      const parsed = JSON.parse(jsonPart) as Record<string, unknown>;

      expect(parsed["id"]).toBe("test-1");
      expect(parsed["domain"]).toBe("doubleclick.net");
      expect(parsed["mode"]).toBe("demo");
      expect(parsed["origin"]).toBeDefined();
    } finally {
      await closeServer(s);
    }
  });
});

// ---------------------------------------------------------------------------
// Mode flag per source
// ---------------------------------------------------------------------------

const sample: QueryEvent = {
  id: "m-1",
  time: 1_700_000_000_000,
  domain: "doubleclick.net",
  client: "192.168.1.10",
  status: "blocked",
};

describe("mode flag per source", () => {
  it("DemoSource wrapped with withMode('demo') reports demo and forwards events", () => {
    const demo = new DemoSource({ seed: 1 });
    const src = withMode("demo", demo);
    const seen: QueryEvent[] = [];
    src.onEvent((e) => seen.push(e));
    demo.emitOne();
    expect(src.mode).toBe("demo");
    expect(seen).toHaveLength(1);
  });

  it("ReplaySource wrapped with withMode('replay') reports replay and forwards events", () => {
    const replay = new ReplaySource([sample], { scheduler: () => () => undefined });
    const src = withMode("replay", replay);
    const seen: QueryEvent[] = [];
    src.onEvent((e) => seen.push(e));
    src.start();
    replay.stop();
    expect(src.mode).toBe("replay");
    expect(seen.map((e) => e.id)).toEqual(["m-1"]);
  });

  it("createEmitterSource('live') reports live and forwards emitted events", () => {
    const src = createEmitterSource("live");
    const seen: QueryEvent[] = [];
    src.onEvent((e) => seen.push(e));
    src.emit(sample);
    expect(src.mode).toBe("live");
    expect(seen).toEqual([sample]);
  });

  it.each(["live", "demo", "replay"] as const)(
    "payload carries mode %s and no demoMode field",
    async (mode) => {
      const port = nextPort();
      const source = makeSource(mode);
      const s = startServer(source, port);
      await waitListening(s);
      try {
        const received = await new Promise<string>((resolve, reject) => {
          const req = http.request(
            { hostname: "localhost", port, path: "/events", method: "GET" },
            (res) => {
              res.once("data", (chunk: Buffer) => {
                req.destroy();
                resolve(chunk.toString());
              });
            },
          );
          req.on("error", (err) => {
            const code = (err as NodeJS.ErrnoException).code;
            if (code !== "ECONNRESET" && code !== "ERR_STREAM_DESTROYED") reject(err);
          });
          req.end();
          setTimeout(() => source.emit(sample), 50);
        });
        const parsed = JSON.parse(received.replace(/^data: /, "").split("\n")[0] ?? "") as Record<
          string,
          unknown
        >;
        expect(parsed["mode"]).toBe(mode);
        expect("demoMode" in parsed).toBe(false);
      } finally {
        await closeServer(s);
      }
    },
  );

  it("withMode keeps the given mode for any event sequence (property)", () => {
    fc.assert(
      fc.property(
        fc.constantFrom<StreamMode>("live", "demo", "replay"),
        fc.array(fc.string(), { maxLength: 10 }),
        (mode, ids) => {
          const inner = createEmitterSource(mode);
          const src = withMode(mode, inner);
          const seen: string[] = [];
          src.onEvent((e) => seen.push(e.id));
          for (const id of ids) inner.emit({ ...sample, id });
          expect(src.mode).toBe(mode);
          expect(seen).toEqual(ids);
        },
      ),
    );
  });
});

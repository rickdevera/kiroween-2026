/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
/**
 * The payload carries `speed` only for replay sources (bundled dataset demo and capture file),
 * and keeps `mode`. Live and the synthetic generator carry no speed (R2.7).
 */
import http from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import {
  createEmitterSource,
  createEventStream,
  withMode,
  type EventSource,
} from "../../../src/server/stream/eventStream.js";
import { DemoSource } from "../../../src/server/demo/source.js";
import { ReplaySource, type Scheduler } from "../../../src/server/demo/replay.js";
import type { QueryEvent } from "../../../src/server/types.js";

const sample: QueryEvent = {
  id: "s-1",
  time: 1_700_000_000_000,
  domain: "allowed-4.invalid",
  client: "demo",
  status: "allowed",
};

/** Starts the stream on a free port, connects, triggers one event, returns the parsed payload. */
async function firstPayload(
  source: EventSource,
  trigger: () => void,
): Promise<Record<string, unknown>> {
  process.env["PORT"] = "0";
  const server = createEventStream(source);
  await new Promise<void>((r) => (server.listening ? r() : server.once("listening", () => r())));
  const { port } = server.address() as AddressInfo;
  try {
    const chunk = await new Promise<string>((resolve, reject) => {
      const req = http.request({ hostname: "localhost", port, path: "/events" }, (res) => {
        res.once("data", (c: Buffer) => {
          req.destroy();
          resolve(c.toString());
        });
      });
      req.on("error", (err) => {
        const code = (err as NodeJS.ErrnoException).code;
        if (code !== "ECONNRESET" && code !== "ERR_STREAM_DESTROYED") reject(err);
      });
      req.end();
      setTimeout(trigger, 50);
    });
    return JSON.parse(chunk.replace(/^data: /, "").split("\n")[0] ?? "") as Record<string, unknown>;
  } finally {
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
  }
}

describe("speed on the payload (R2.7)", () => {
  it.each(["demo", "replay"] as const)(
    "replay source tagged %s carries mode and speed",
    async (mode) => {
      const replay = new ReplaySource([sample], { speed: 20, scheduler: () => () => undefined });
      const src = withMode(mode, replay, replay.speed);
      expect(src.speed).toBe(20);
      const p = await firstPayload(src, () => replay.start());
      expect(p["mode"]).toBe(mode);
      expect(p["speed"]).toBe(20);
      expect(p["time"]).toBe(sample.time);
      expect(p["status"]).toBe("allowed");
    },
  );

  it("a replay carries passShiftMs only after its first loop pass (R2.12)", async () => {
    const two: QueryEvent[] = [sample, { ...sample, id: "s-2", time: sample.time + 1000 }];
    let pending: (() => void) | null = null;
    const scheduler: Scheduler = (fn) => {
      pending = fn;
      return () => (pending = null);
    };
    const replay = new ReplaySource(two, { scheduler, loop: true });
    const src = withMode("replay", replay, replay.speed, () => replay.currentPassShiftMs);
    const first = await firstPayload(src, () => replay.start());
    expect("passShiftMs" in first).toBe(false);
    // Second event of pass 0, then the first event of pass 1.
    (pending as (() => void) | null)?.();
    const p = await firstPayload(src, () => (pending as (() => void) | null)?.());
    replay.stop();
    expect(p["id"]).toBe("s-1~p1");
    expect(p["passShiftMs"]).toBe(replay.passShiftMs);
    expect((p["time"] as number) - (p["passShiftMs"] as number)).toBe(sample.time);
  });
  it("the synthetic generator and live carry no passShiftMs", async () => {
    const demo = new DemoSource({ seed: 4 });
    const p = await firstPayload(withMode("demo", demo), () => demo.emitOne());
    expect("passShiftMs" in p).toBe(false);
    const live = createEmitterSource("live");
    const l = await firstPayload(live, () => live.emit(sample));
    expect("passShiftMs" in l).toBe(false);
  });
  it("a replay at 1x still carries speed 1", async () => {
    const replay = new ReplaySource([sample], { scheduler: () => () => undefined });
    const p = await firstPayload(withMode("replay", replay, replay.speed), () => replay.start());
    expect(p["speed"]).toBe(1);
  });

  it("the synthetic generator is demo with no speed", async () => {
    const demo = new DemoSource({ seed: 3 });
    const src = withMode("demo", demo);
    expect("speed" in src).toBe(false);
    const p = await firstPayload(src, () => demo.emitOne());
    expect(p["mode"]).toBe("demo");
    expect("speed" in p).toBe(false);
  });

  it("live has no speed", async () => {
    const live = createEmitterSource("live");
    const p = await firstPayload(live, () => live.emit(sample));
    expect(p["mode"]).toBe("live");
    expect("speed" in p).toBe(false);
  });
});

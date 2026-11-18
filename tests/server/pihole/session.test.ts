/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Session handling tests. Uses the real pihole-js SDK with a fake fetch, so the
 * SDK's session cache is exercised: start-up plus N polls must log in once.
 */
import { describe, it, expect } from "vitest";
import { EventEmitter } from "node:events";
import { PiholeQueryClient, isSeatsExceeded } from "../../../src/server/pihole/client.js";
import { registerShutdown } from "../../../src/server/pihole/shutdown.js";

function fakePihole(password = "secret") {
  const calls: string[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const path = new URL(String(input)).pathname;
    calls.push(`${method} ${path}`);
    const json = (status: number, body: unknown) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
      });
    if (path === "/api/auth" && method === "POST") {
      const body = JSON.parse(String(init?.body)) as { password: string };
      return body.password === password
        ? json(200, { session: { valid: true, sid: "SID1", validity: 300 } })
        : json(401, { error: { key: "unauthorized", message: "unauthorized" } });
    }
    if (path === "/api/auth" && method === "DELETE") return new Response(null, { status: 204 });
    if (path === "/api/queries") {
      return json(200, { queries: [], cursor: 0, recordsTotal: 0, recordsFiltered: 0 });
    }
    return json(404, {});
  }) as typeof fetch;
  return { calls, fetchImpl };
}

const count = (calls: string[], what: string) => calls.filter((c) => c === what).length;

function makeClient(password: string, fetchImpl: typeof fetch) {
  return new PiholeQueryClient({ baseUrl: "http://pi.hole", password, fetch: fetchImpl });
}

describe("session handling", () => {
  it("logs in once for start-up plus N polls", async () => {
    const { calls, fetchImpl } = fakePihole();
    const client = makeClient("secret", fetchImpl);
    expect((await client.checkAuth()).ok).toBe(true);
    for (let i = 0; i < 5; i++) expect((await client.pollRawSince(0)).ok).toBe(true);
    expect(count(calls, "POST /api/auth")).toBe(1);
  });

  it("returns auth_failed for a wrong password", async () => {
    const { fetchImpl } = fakePihole();
    const res = await makeClient("wrong", fetchImpl).checkAuth();
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.kind).toBe("auth_failed");
  });

  it("logout ends the session once, and is a no-op when none was opened", async () => {
    const { calls, fetchImpl } = fakePihole();
    const client = makeClient("secret", fetchImpl);
    await client.logout();
    expect(calls).toEqual([]);
    await client.checkAuth();
    await client.logout();
    await client.logout();
    expect(count(calls, "DELETE /api/auth")).toBe(1);
  });

  it("SIGINT and SIGTERM call logout, then exit, once", async () => {
    let logouts = 0;
    const exits: number[] = [];
    const bus = new EventEmitter();
    registerShutdown(
      {
        logout: async () => {
          logouts++;
        },
      },
      bus,
      (c) => exits.push(c),
    );
    bus.emit("SIGINT");
    bus.emit("SIGTERM");
    await new Promise((r) => setTimeout(r, 0));
    expect(logouts).toBe(1);
    expect(exits).toEqual([0]);
  });

  it("two SIGINTs call logout once and exit once, and exit waits for logout", async () => {
    let logouts = 0;
    let release: () => void = () => undefined;
    const exits: number[] = [];
    const bus = new EventEmitter();
    registerShutdown(
      {
        logout: () =>
          new Promise<void>((resolve) => {
            logouts++;
            release = resolve;
          }),
      },
      bus,
      (c) => exits.push(c),
    );
    bus.emit("SIGINT");
    bus.emit("SIGINT");
    await new Promise((r) => setTimeout(r, 5));
    expect(logouts).toBe(1);
    expect(exits).toEqual([]);
    expect(bus.listenerCount("SIGINT")).toBe(1);
    release();
    await new Promise((r) => setTimeout(r, 5));
    expect(exits).toEqual([0]);
  });

  it("exits after the timeout when logout hangs", async () => {
    const exits: number[] = [];
    const bus = new EventEmitter();
    registerShutdown(
      { logout: () => new Promise<void>(() => undefined) },
      bus,
      (c) => exits.push(c),
      20,
    );
    bus.emit("SIGINT");
    await new Promise((r) => setTimeout(r, 5));
    expect(exits).toEqual([]);
    await new Promise((r) => setTimeout(r, 40));
    expect(exits).toEqual([0]);
  });

  it("detects the seats-exceeded error", () => {
    expect(isSeatsExceeded({ kind: "unknown", message: "poll queries: API seats exceeded" })).toBe(
      true,
    );
    expect(isSeatsExceeded({ kind: "unknown", message: "boom" })).toBe(false);
  });
});

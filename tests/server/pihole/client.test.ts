/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */

/**
 * Unit tests for the Pi-hole client.
 *
 * Uses a mock of pihole-js so no real Pi-hole instance is needed.
 * Tests: auth success, auth failure, poll success, transient error + retry,
 * permanent auth failure (no retry).
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { PiholeQueryClient, backoffDelay, isRetryable } from "../../../src/server/pihole/client.js";
import type { PiholeError } from "../../../src/server/types.js";

// ---------------------------------------------------------------------------
// Mock pihole-js
// ---------------------------------------------------------------------------

const mockAuthCheck = vi.fn();
const mockAuthLogin = vi.fn();
const mockQueriesList = vi.fn();

vi.mock("pihole-js", () => {
  return {
    default: vi.fn(() => ({
      auth: { check: mockAuthCheck, login: mockAuthLogin },
      queries: { list: mockQueriesList },
    })),
  };
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeQueryEntry(overrides: Record<string, unknown> = {}) {
  return {
    id: 1001,
    time: 1_700_000_000.123,
    type: "A",
    domain: "ads.example.com",
    cname: null,
    status: "GRAVITY",
    client: { ip: "192.168.1.10", name: "laptop.local" },
    dnssec: null,
    reply: { type: "NODATA", time: 0.5 },
    list_id: null,
    upstream: null,
    ...overrides,
  };
}

function makeQueriesResponse(entries: ReturnType<typeof makeQueryEntry>[]) {
  return {
    queries: entries,
    cursor: 0,
    recordsTotal: entries.length,
    recordsFiltered: entries.length,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("PiholeQueryClient", () => {
  let client: PiholeQueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    client = new PiholeQueryClient({
      baseUrl: "http://pi.hole",
      password: "secret",
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // --- checkAuth ---

  describe("checkAuth", () => {
    beforeEach(() => {
      // On a password-protected Pi-hole the unauthenticated check always returns 401.
      mockAuthCheck.mockRejectedValue(new Error("401 Unauthorized"));
    });
    it("returns ok:true through a session-authenticated request, without a second login", async () => {
      mockQueriesList.mockResolvedValueOnce(makeQueriesResponse([]));
      const result = await client.checkAuth();
      expect(result.ok).toBe(true);
      expect(mockQueriesList).toHaveBeenCalledTimes(1);
      expect(mockAuthLogin).not.toHaveBeenCalled();
      expect(mockAuthCheck).not.toHaveBeenCalled();
    });
    it("returns ok:false with auth_failed when the password is wrong", async () => {
      mockQueriesList.mockRejectedValueOnce(new Error("Password incorrect"));
      const result = await client.checkAuth();
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.kind).toBe("auth_failed");
      }
    });
    it("returns ok:false with unreachable when host is not reachable", async () => {
      mockQueriesList.mockRejectedValueOnce(new Error("fetch failed ECONNREFUSED"));
      const result = await client.checkAuth();
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.kind).toBe("unreachable");
      }
    });
  });

  // --- pollSince ---

  describe("pollSince", () => {
    it("returns QueryEvent objects with correct shape on success", async () => {
      const entry = makeQueryEntry();
      mockQueriesList.mockResolvedValueOnce(makeQueriesResponse([entry]));

      const result = await client.pollSince(1_699_000_000_000);

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value).toHaveLength(1);
      const event = result.value[0]!;
      expect(event.id).toBe("1001");
      expect(event.domain).toBe("ads.example.com");
      expect(event.client).toBe("laptop.local");
      expect(event.status).toBe("blocked");
      // time should be in milliseconds
      expect(event.time).toBeGreaterThan(1_000_000_000_000);
    });

    it("classifies GRAVITY status as blocked", async () => {
      mockQueriesList.mockResolvedValueOnce(
        makeQueriesResponse([makeQueryEntry({ status: "GRAVITY" })]),
      );
      const result = await client.pollSince(0);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value[0]!.status).toBe("blocked");
    });

    it("classifies FORWARDED status as allowed", async () => {
      mockQueriesList.mockResolvedValueOnce(
        makeQueriesResponse([makeQueryEntry({ status: "FORWARDED" })]),
      );
      const result = await client.pollSince(0);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value[0]!.status).toBe("allowed");
    });

    it("classifies null status as allowed", async () => {
      mockQueriesList.mockResolvedValueOnce(
        makeQueriesResponse([makeQueryEntry({ status: null })]),
      );
      const result = await client.pollSince(0);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value[0]!.status).toBe("allowed");
    });

    it("returns events sorted oldest-first", async () => {
      const entries = [
        makeQueryEntry({ id: 3, time: 1_700_000_003 }),
        makeQueryEntry({ id: 1, time: 1_700_000_001 }),
        makeQueryEntry({ id: 2, time: 1_700_000_002 }),
      ];
      mockQueriesList.mockResolvedValueOnce(makeQueriesResponse(entries));

      const result = await client.pollSince(0);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const ids = result.value.map((e) => Number(e.id));
      expect(ids).toEqual([1, 2, 3]);
    });

    it("falls back to IP when client name is null", async () => {
      mockQueriesList.mockResolvedValueOnce(
        makeQueriesResponse([makeQueryEntry({ client: { ip: "10.0.0.5", name: null } })]),
      );
      const result = await client.pollSince(0);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value[0]!.client).toBe("10.0.0.5");
    });

    it("returns ok:false with unreachable on network error", async () => {
      mockQueriesList.mockRejectedValueOnce(new Error("ECONNREFUSED 192.168.1.1:80"));

      const result = await client.pollSince(0);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.kind).toBe("unreachable");
      }
    });

    it("returns ok:false with auth_failed on 401 during poll", async () => {
      mockQueriesList.mockRejectedValueOnce(new Error("401 Unauthorized"));

      const result = await client.pollSince(0);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.kind).toBe("auth_failed");
      }
    });

    it("returns empty array when Pi-hole returns no queries", async () => {
      mockQueriesList.mockResolvedValueOnce(makeQueriesResponse([]));

      const result = await client.pollSince(0);

      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value).toHaveLength(0);
    });
  });
});

// ---------------------------------------------------------------------------
// backoffDelay
// ---------------------------------------------------------------------------

describe("backoffDelay", () => {
  it("starts at 1000 ms on attempt 0", () => {
    expect(backoffDelay(0)).toBe(1_000);
  });

  it("doubles each attempt", () => {
    expect(backoffDelay(1)).toBe(2_000);
    expect(backoffDelay(2)).toBe(4_000);
    expect(backoffDelay(3)).toBe(8_000);
  });

  it("caps at 60 000 ms", () => {
    expect(backoffDelay(100)).toBe(60_000);
  });
});

// ---------------------------------------------------------------------------
// isRetryable
// ---------------------------------------------------------------------------

describe("isRetryable", () => {
  it("returns false for auth_failed", () => {
    const err: PiholeError = { kind: "auth_failed", message: "bad password" };
    expect(isRetryable(err)).toBe(false);
  });

  it("returns true for unreachable", () => {
    const err: PiholeError = { kind: "unreachable", message: "ECONNREFUSED" };
    expect(isRetryable(err)).toBe(true);
  });

  it("returns true for api_error", () => {
    const err: PiholeError = { kind: "api_error", message: "500" };
    expect(isRetryable(err)).toBe(true);
  });

  it("returns true for unknown", () => {
    const err: PiholeError = { kind: "unknown", message: "?" };
    expect(isRetryable(err)).toBe(true);
  });
});

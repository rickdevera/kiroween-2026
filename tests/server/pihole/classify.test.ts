/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import { classifyStatus } from "../../../src/server/pihole/client.js";

// Pi-hole FTL v6 status names (src/datastructure.c).
const table: Array<[string | null, "blocked" | "allowed"]> = [
  ["GRAVITY", "blocked"],
  ["REGEX", "blocked"],
  ["DENYLIST", "blocked"],
  ["EXTERNAL_BLOCKED_IP", "blocked"],
  ["EXTERNAL_BLOCKED_NULL", "blocked"],
  ["EXTERNAL_BLOCKED_NXRA", "blocked"],
  ["EXTERNAL_BLOCKED_EDE15", "blocked"],
  ["GRAVITY_CNAME", "blocked"],
  ["REGEX_CNAME", "blocked"],
  ["DENYLIST_CNAME", "blocked"],
  ["FORWARDED", "allowed"],
  ["CACHE", "allowed"],
  ["CACHE_STALE", "allowed"],
  ["RETRIED", "allowed"],
  ["RETRIED_DNSSEC", "allowed"],
  ["IN_PROGRESS", "allowed"],
  ["DBBUSY", "allowed"],
  ["SPECIAL_DOMAIN", "allowed"],
  ["UNKNOWN", "allowed"],
  ["1", "allowed"],
  ["14", "allowed"],
  [null, "allowed"],
];

describe("classifyStatus", () => {
  it.each(table)("%s -> %s", (raw, expected) => {
    expect(classifyStatus(raw)).toBe(expected);
  });

  it("is case-insensitive", () => {
    expect(classifyStatus("gravity")).toBe("blocked");
  });
});

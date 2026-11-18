/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import { resolveHighContrast, resolveReducedMotion } from "../../../src/client/settings/prefs.js";

describe("resolveReducedMotion (R8.3)", () => {
  it("follows the OS preference when the user has not chosen", () => {
    expect(resolveReducedMotion(undefined, true)).toBe(true);
    expect(resolveReducedMotion(undefined, false)).toBe(false);
  });
  it("lets the user's choice win either way", () => {
    expect(resolveReducedMotion(true, false)).toBe(true);
    expect(resolveReducedMotion(false, true)).toBe(false);
  });
});

describe("resolveHighContrast (R8.3)", () => {
  it("follows the OS preference when the user has not chosen", () => {
    expect(resolveHighContrast(undefined, true)).toBe(true);
    expect(resolveHighContrast(undefined, false)).toBe(false);
  });
  it("lets the user's choice win", () => {
    expect(resolveHighContrast(false, true)).toBe(false);
    expect(resolveHighContrast(true, false)).toBe(true);
  });
});

/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from "vitest";
import {
  clampVolume,
  resolveAutoDefense,
  resolveHighContrast,
  resolveReducedMotion,
} from "../../../src/client/settings/prefs.js";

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
describe("clampVolume (R8.4)", () => {
  it("keeps volume in [0,1]", () => {
    expect(clampVolume(0.5, 0.9)).toBe(0.5);
    expect(clampVolume(2, 0.9)).toBe(1);
    expect(clampVolume(-2, 0.9)).toBe(0);
  });
  it("keeps the current volume for a non-number", () => {
    expect(clampVolume(Number.NaN, 0.9)).toBe(0.9);
    expect(clampVolume(Number.POSITIVE_INFINITY, 0.9)).toBe(0.9);
  });
});
describe("resolveAutoDefense (R5.4, tech steering Decision 4)", () => {
  it("starts off when nothing is stored", () => {
    expect(resolveAutoDefense(undefined)).toBe(false);
  });
  it("uses the stored value when present", () => {
    expect(resolveAutoDefense(true)).toBe(true);
    expect(resolveAutoDefense(false)).toBe(false);
  });
});

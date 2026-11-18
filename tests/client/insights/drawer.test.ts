/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import {
  drawerMotion,
  isDrawerToggleKey,
  nextDrawer,
} from "../../../src/client/insights/drawer.js";

describe("nextDrawer (R7.4)", () => {
  it("toggle flips the state", () => {
    expect(nextDrawer({ open: false }, "toggle").open).toBe(true);
    expect(nextDrawer({ open: true }, "toggle").open).toBe(false);
  });
  it("escape and close shut it, and do nothing when already shut", () => {
    expect(nextDrawer({ open: true }, "escape").open).toBe(false);
    expect(nextDrawer({ open: false }, "escape").open).toBe(false);
    expect(nextDrawer({ open: true }, "close").open).toBe(false);
  });
  it("activating the HUD opens it and never closes it", () => {
    expect(nextDrawer({ open: false }, "hud").open).toBe(true);
    expect(nextDrawer({ open: true }, "hud").open).toBe(true);
  });
  it("does not mutate its input", () => {
    const s = { open: false };
    nextDrawer(s, "toggle");
    expect(s.open).toBe(false);
  });
});

describe("isDrawerToggleKey", () => {
  it("accepts i in either case without modifiers", () => {
    expect(isDrawerToggleKey("i")).toBe(true);
    expect(isDrawerToggleKey("I")).toBe(true);
  });
  it("ignores other keys and modified presses", () => {
    expect(isDrawerToggleKey("x")).toBe(false);
    expect(isDrawerToggleKey(" ")).toBe(false);
    expect(isDrawerToggleKey("i", { ctrl: true })).toBe(false);
    expect(isDrawerToggleKey("i", { meta: true })).toBe(false);
    expect(isDrawerToggleKey("i", { alt: true })).toBe(false);
  });
});

describe("drawerMotion (R8.5)", () => {
  it("is none under reduced motion and slide otherwise", () => {
    expect(drawerMotion(true)).toBe("none");
    expect(drawerMotion(false)).toBe("slide");
  });
});

/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import { hudLabel, hudText } from "../../../src/client/status/hud.js";
import {
  boardLines,
  createStatus,
  recordEvent,
  snapshot,
} from "../../../src/client/status/status.js";

describe("corner HUD (R6.4)", () => {
  it("shows DEFCON and Pi-hole totals", () => {
    const s = createStatus();
    recordEvent(s, 1, "blocked");
    recordEvent(s, 2, "allowed");
    const snap = snapshot(s, 3);
    expect(hudText(snap)).toContain("DEFCON " + snap.defcon);
    expect(hudText(snap)).toContain("Q 2");
    expect(hudText(snap)).toContain("Blocked 1");
    expect(hudText(snap)).toContain("Allowed 1");
    expect(hudLabel(snap)).toContain("2 queries");
  });
  it("canvas lines no longer repeat DEFCON or totals", () => {
    const text = boardLines(snapshot(createStatus(), 0), true).join("\n");
    expect(text).not.toContain("DEFCON");
    expect(text).not.toContain("Queries");
    expect(text).toContain("Auto-defense ON");
  });
});

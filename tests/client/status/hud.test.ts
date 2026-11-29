/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { hudLabel, hudText } from "../../../src/client/status/hud.js";
import {
  boardLines,
  createStatus,
  recordEvent,
  recordScore,
  snapshot,
} from "../../../src/client/status/status.js";

describe("corner HUD (R6.4)", () => {
  it("shows Threat Level and Pi-hole totals", () => {
    const s = createStatus();
    recordEvent(s, 1, "blocked");
    recordEvent(s, 2, "allowed");
    const snap = snapshot(s, 3);
    expect(hudText(snap)).toContain("Threat Level " + snap.threatLevel + ": ");
    expect(hudText(snap)).toContain("Q 2");
    expect(hudText(snap)).toContain("Blocked 1");
    expect(hudText(snap)).toContain("Allowed 1");
    expect(hudLabel(snap)).toContain("2 queries");
  });
  it("canvas lines no longer repeat Threat Level or totals", () => {
    const text = boardLines(snapshot(createStatus(), 0), true).join("\n");
    expect(text).not.toContain("Threat Level");
    expect(text).not.toContain("Queries");
    expect(text).toContain("Auto-defense ON");
  });
  it("labels the game score Your hits, apart from Confirmed hits (R6.2, R12.7)", () => {
    const s = createStatus();
    recordScore(s, 4);
    const text = boardLines(snapshot(s, 0), false).join("\n");
    expect(text).toContain("Your hits 4");
    expect(text).not.toContain("Game score");
    expect(text).not.toContain("Confirmed hits");
  });
  it("the accessible name starts with the Threat Level label", () => {
    const snap = snapshot(createStatus(), 0);
    expect(hudLabel(snap).startsWith("Threat Level 5: CALM. ")).toBe(true);
  });
  it("index.html HUD starts at Threat Level 5: CALM (R6.5)", () => {
    const html = readFileSync(
      fileURLToPath(new URL("../../../src/client/index.html", import.meta.url)),
      "utf8",
    );
    const hud = /<button id="hud"[^>]*>([\s\S]*?)<\/button>/.exec(html);
    expect(hud?.[1]?.trim()).toBe("Threat Level 5: CALM");
  });
});

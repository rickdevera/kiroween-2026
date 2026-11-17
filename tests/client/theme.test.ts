/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { ALLOWED_ARC_STYLE, PHOSPHOR } from "../../src/client/board/draw.js";

const clientDir = resolve(new URL(".", import.meta.url).pathname, "../../src/client");
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}
const sources = files(clientDir)
  .filter((f) => /\.(ts|html)$/.test(f))
  .map((f) => ({ f, text: readFileSync(f, "utf8") }));

describe("theme (R9)", () => {
  it("uses a green phosphor color for the board's own marks", () => {
    expect(PHOSPHOR).toMatch(/^#[0-9a-f]{6}$/);
    const g = parseInt(PHOSPHOR.slice(3, 5), 16);
    const r = parseInt(PHOSPHOR.slice(1, 3), 16);
    expect(g).toBeGreaterThan(r);
  });
  it("uses the allowed-traffic pale white nowhere except the allowed arc style", () => {
    expect(ALLOWED_ARC_STYLE.color).toBe("rgba(236,242,248,");
    for (const { f, text } of sources) {
      if (f.endsWith("board/draw.ts")) {
        expect(text.split("236,242,248").length - 1).toBe(1);
      } else {
        expect(text).not.toContain("236,242,248");
      }
      expect(text.toLowerCase()).not.toMatch(/#fff(fff)?\b/);
    }
  });
  it("names no third-party brand or trademark in client code", () => {
    for (const { text } of sources) {
      expect(text).not.toMatch(/norad|wargames|pac-?man|plants vs|walking dead/i);
    }
  });
});

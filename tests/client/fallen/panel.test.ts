/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FALLEN_TITLE, confirmedHitsText } from "../../../src/client/fallen/panel.js";
import { FALLEN_CELL_PX, FALLEN_FONT_PX } from "../../../src/client/tuning.js";

const read = (rel: string): string =>
  readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
const html = read("../../../src/client/index.html");
const rule = (selector: string): string => {
  const m = html.match(new RegExp(`\\n\\s*${selector} \\{([^}]*)\\}`));
  expect(m, selector).not.toBeNull();
  return m![1];
};
const markup = (): string => {
  const m = html.match(/<div id="fallen"[^>]*>([\s\S]*?)<\/div>\s*<ul id="legend"/);
  expect(m).not.toBeNull();
  return m![1];
};

describe("Whacked! panel text (R12.1, R12.7)", () => {
  it("is titled Whacked! and counts Confirmed hits", () => {
    expect(FALLEN_TITLE).toBe("Whacked!");
    expect(confirmedHitsText(0)).toBe("Confirmed hits: 0");
    expect(confirmedHitsText(1234)).toBe("Confirmed hits: 1234");
  });
});

describe("index.html Whacked! panel markup (R12.1, R12.6, R12.7, R12.9)", () => {
  it("has the title, then the grid, then Confirmed hits, starting hidden", () => {
    expect(html).toMatch(/<div id="fallen" hidden>/);
    const m = markup();
    const title = m.indexOf("Whacked!");
    const grid = m.indexOf("data-grid");
    const count = m.indexOf("data-count");
    expect(title).toBeGreaterThan(-1);
    expect(grid).toBeGreaterThan(title);
    expect(count).toBeGreaterThan(grid);
    expect(m).toMatch(/<p data-count>Confirmed hits: 0<\/p>/);
  });
  it("the title is not a heading, and nothing in the panel is a live region", () => {
    const m = markup();
    expect(m).not.toMatch(/<h[1-6]/);
    expect(m).not.toMatch(/aria-live|role="status"|role="alert"/);
    expect(m).not.toMatch(/aria-hidden="true"[^>]*data-grid|data-grid[^>]*aria-hidden/);
  });
  it("no longer has the single-face crossfade canvases or the corner stack", () => {
    expect(html).not.toMatch(/fallen-faces/);
    expect(html).not.toMatch(/corner-left/);
    expect(markup()).not.toMatch(/<canvas/);
  });
  it("does not take pointer input, sits below the HUD and drawer, at the left edge", () => {
    const r = rule("#fallen");
    expect(r).toMatch(/pointer-events: none/);
    expect(r).toMatch(/position: absolute/);
    expect(r).toMatch(/left: 12px/);
    expect(r).toMatch(/top: var\(--fallen-top/);
    expect(r).toMatch(/z-index: 1;/);
  });
  it("uses 9px text for the title, cell counts and Confirmed hits, never below", () => {
    const r = rule("#fallen");
    const font = r.match(/font: bold (\d+)px/);
    expect(Number(font![1])).toBe(FALLEN_FONT_PX);
    expect(Number(font![1])).toBeGreaterThanOrEqual(9);
    // The title, the counts and Confirmed hits inherit that one font; nothing sets a smaller one.
    for (const sel of ["#fallen p", "#fallen \\.cell span"]) expect(rule(sel)).not.toMatch(/font/);
  });
  it("lays the grid out as 2 fixed columns of about 40px faces", () => {
    const g = rule("#fallen \\[data-grid\\]");
    expect(g).toMatch(/display: grid/);
    expect(g).toMatch(new RegExp(`grid-template-columns: repeat\\(2, ${FALLEN_CELL_PX}px\\)`));
    const c = rule("#fallen \\.cell canvas");
    expect(c).toMatch(new RegExp(`width: ${FALLEN_CELL_PX}px`));
    expect(c).toMatch(new RegExp(`height: ${FALLEN_CELL_PX}px`));
  });
  it("shows every cell at full opacity: no opacity or transition on the cells (R12.9)", () => {
    for (const sel of ["#fallen \\.cell", "#fallen \\.cell canvas"]) {
      expect(rule(sel)).not.toMatch(/opacity|transition|animation/);
    }
  });
  it("is hidden on small screens and when the space is too short", () => {
    expect(html).toMatch(
      /@media \(max-width: 700px\), \(max-height: 420px\) \{\s*#fallen,\s*#legend \{\s*display: none;/,
    );
    expect(rule("#fallen\\.no-room")).toMatch(/visibility: hidden/);
  });
});

describe("main.ts and panel.ts wording", () => {
  it("visible text and comments say Whacked!, not The Fallen", () => {
    for (const rel of [
      "../../../src/client/main.ts",
      "../../../src/client/index.html",
      "../../../src/client/fallen/panel.ts",
      "../../../src/client/fallen/timing.ts",
      "../../../src/client/fallen/layout.ts",
      "../../../src/client/fallen/legend.ts",
      "../../../src/client/tuning.ts",
      "../../../src/client/status/flashBudget.ts",
      "../../../src/client/board/types.ts",
    ])
      expect(read(rel)).not.toMatch(/The Fallen/);
  });
});

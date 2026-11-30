/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  CLEAR_PX,
  EDGE_PX,
  INFO_TEXT,
  TITLE_TEXT,
  outsidePointerAction,
  popoverMaxWidth,
  titleMaxWidth,
  titleTop,
} from "../../../src/client/settings/info.js";
import type { Box, PointerPlace } from "../../../src/client/settings/info.js";
import { nextPanels } from "../../../src/client/settings/dialog.js";
import { crosshairSource } from "../../../src/client/board/crosshair.js";

const read = (rel: string): string =>
  readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
const html = read("../../../src/client/index.html");
const mainSrc = read("../../../src/client/main.ts");
const infoSrc = read("../../../src/client/settings/info.ts")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\/\/.*$/gm, "");
const between = (s: string, from: string, to: string): string => {
  const a = s.indexOf(from);
  return a < 0 ? "" : s.slice(a, s.indexOf(to, a));
};
const textOf = (fragment: string): string =>
  fragment
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
/** One CSS rule body, by its exact selector line. */
const cssRule = (selector: string): string => between(html, "      " + selector + " {", "}");

describe("title and popover text (R8.26, R8.30)", () => {
  it("the title is exactly the R8.26 title", () => {
    expect(TITLE_TEXT).toBe("ZWACS · Threat Level Dashboard");
    expect(textOf(between(html, '<span id="title-text">', "</span>"))).toBe(TITLE_TEXT);
  });
  it("the popover reads exactly the R8.26 text", () => {
    expect(INFO_TEXT).toBe(
      "Zombies are DNS queries your Pi-hole blocked. Click one to fire at it. Arrows move the " +
        "crosshair, Space or Enter fires. i insights, s settings, h Halloween.",
    );
    expect(textOf(between(html, '<div id="info-popover"', "</div>"))).toBe(INFO_TEXT);
  });
  it("the popover text names no domain", () => {
    const domain = /\b[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}\b/i;
    expect(INFO_TEXT).not.toMatch(domain);
    expect(TITLE_TEXT).not.toMatch(domain);
    expect(textOf(between(html, '<div id="top-center">', '<div id="mode-label"'))).not.toMatch(
      domain,
    );
  });
  it("the title and popover rules import nothing that holds traffic data", () => {
    const imports = [...infoSrc.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1]);
    expect(imports).toEqual(["./dialog.js"]);
    // Code only: the fixed copy itself says "insights", so string literals are left out.
    const code = infoSrc.replace(/"[^"]*"/g, '""');
    expect(code).not.toMatch(/status|insight|board|domain|score|event|count/i);
  });
});

describe("(i) button and popover markup (R8.26, R8.27, R8.33)", () => {
  const btn = between(html, 'id="info-open"', "</button>");
  const pop = between(html, '<div id="info-popover"', ">");
  it("the (i) button follows the title, is a real button with a name, and controls the popover", () => {
    const bar = between(html, '<div id="title-bar">', '<div id="mode-label"');
    expect(bar.indexOf('id="title-text"')).toBeLessThan(bar.indexOf('id="info-open"'));
    expect(btn).toContain('type="button"');
    expect(btn).toContain('aria-label="How to play"');
    expect(btn).toContain('aria-expanded="false"');
    expect(btn).toContain('aria-controls="info-popover"');
    expect(btn).not.toContain("tabindex");
  });
  it("the popover starts hidden, is not a modal and is not a live region", () => {
    expect(pop).toContain("hidden");
    expect(pop).not.toMatch(/aria-live|role="(status|alert|log|dialog)"|aria-modal/);
  });
  it("the source label and replay clock sit directly below the title (R8.29)", () => {
    const col = between(html, '<div id="top-center">', '<div id="info-popover"');
    const t = col.indexOf('id="title-bar"');
    const m = col.indexOf('id="mode-label"');
    const c = col.indexOf('id="replay-clock"');
    expect(t).toBeGreaterThan(-1);
    expect(m).toBeGreaterThan(t);
    expect(c).toBeGreaterThan(m);
  });
});

describe("cursor, stacking and motion (R5.6, R8.29, R8.30)", () => {
  it("cursor: none stays on the canvas only", () => {
    expect([...html.matchAll(/cursor:\s*none/g)].length).toBe(1);
    expect(cssRule("#board")).toMatch(/cursor:\s*none/);
    expect(cssRule("#title-bar")).toMatch(/cursor:\s*default/);
    expect(cssRule("#info-popover")).toMatch(/cursor:\s*default/);
  });
  it("over the title, (i) or popover the crosshair hides so the normal cursor shows", () => {
    // board.ts treats any element above the canvas other than body as UI (R5.6).
    fc.assert(
      fc.property(fc.boolean(), (focused) => {
        expect(
          crosshairSource({ pointerOverMap: false, pointerOverUi: true, canvasFocused: focused }),
        ).toBe("none");
      }),
    );
  });
  it("title and popover sit above the canvas and below the drawer", () => {
    expect(cssRule("#top-center")).toMatch(/z-index:\s*2;/);
    expect(cssRule("#info-popover")).toMatch(/z-index:\s*2;/);
    expect(cssRule("#drawer")).toMatch(/z-index:\s*3;/);
  });
  it("the popover has no animation or transition, so it never blinks", () => {
    const rules = [...html.matchAll(/#info-popover[^{]*\{[^}]*\}/g)].map((m) => m[0]);
    expect(rules.length).toBeGreaterThan(0);
    for (const r of rules) expect(r).not.toMatch(/animation|transition/);
    expect(cssRule("#title-bar")).not.toMatch(/animation|transition/);
  });
});

describe("outside click (R8.27, R5.1)", () => {
  const places: PointerPlace[] = ["popover", "info-button", "elsewhere"];
  it("a click on the map closes an open popover", () => {
    expect(outsidePointerAction(true, "elsewhere")).toBe("close-info");
    expect(nextPanels({ dialog: false, drawer: false, info: true }, "close-info").info).toBe(false);
  });
  it("a click on the popover or the (i) button does not; nothing happens with it closed", () => {
    expect(outsidePointerAction(true, "popover")).toBeNull();
    expect(outsidePointerAction(true, "info-button")).toBeNull();
    for (const p of places) expect(outsidePointerAction(false, p)).toBeNull();
  });
  it("only ever closes, so it cannot open a panel or move focus", () => {
    fc.assert(
      fc.property(fc.boolean(), fc.constantFrom(...places), (open, place) => {
        expect([null, "close-info"]).toContain(outsidePointerAction(open, place));
      }),
    );
  });
  it("the map click still fires: nothing in main.ts stops the pointer event", () => {
    // The board fires from its own canvas pointerdown listener (board.ts). main.ts only listens
    // on the document and never stops the event, so both run for one click.
    expect(mainSrc).not.toMatch(/stopPropagation|stopImmediatePropagation/);
    const handler = between(mainSrc, 'document.addEventListener("pointerdown", (e) => {', "});");
    expect(handler).toContain("outsidePointerAction");
    expect(handler).not.toMatch(/preventDefault|focus\(/);
  });
});

describe("layout keeps clear (R8.29)", () => {
  const box = (left: number, width: number, top: number, height: number): Box => ({
    left,
    right: left + width,
    top,
    bottom: top + height,
  });
  const overlaps = (a: Box, b: Box): boolean =>
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  it("at any width the title never overlaps the HUD or the top-right buttons", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 200, max: 4000 }),
        fc.integer({ min: 1, max: 4000 }),
        fc.integer({ min: 20, max: 4000 }),
        fc.integer({ min: 20, max: 120 }),
        fc.integer({ min: 20, max: 400 }),
        fc.integer({ min: 20, max: 60 }),
        fc.integer({ min: 20, max: 60 }),
        (vw, rawTitle, hudW, hudH, barW, barH, titleH) => {
          const titleW = Math.min(rawTitle, titleMaxWidth(vw));
          const hud = box(EDGE_PX, Math.min(hudW, vw - EDGE_PX), EDGE_PX, hudH);
          const bar = box(vw - EDGE_PX - barW, barW, EDGE_PX, barH);
          const top = titleTop(vw, titleW, hud, bar);
          const title = box((vw - titleW) / 2, titleW, top, titleH);
          expect(overlaps(title, hud)).toBe(false);
          expect(overlaps(title, bar)).toBe(false);
        },
      ),
    );
  });
  it("stays in the top row when there is room, and drops below both when there is not", () => {
    const hud = box(12, 300, 12, 25);
    const bar = box(1280 - 12 - 120, 120, 12, 24);
    expect(titleTop(1280, 300, hud, bar)).toBe(EDGE_PX);
    expect(titleTop(700, 300, hud, bar)).toBe(37 + CLEAR_PX);
  });
  it("where the Whacked! panel or legend is shown, the popover never overlaps them", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 701, max: 4000 }),
        fc.integer({ min: 1, max: 300 }),
        fc.integer({ min: 1, max: 4000 }),
        (vw, cornerW, rawW) => {
          const corner = box(EDGE_PX, cornerW, 300, 200);
          const w = Math.min(rawW, popoverMaxWidth(vw, corner));
          const pop = box((vw - w) / 2, w, 0, 1000);
          if (w > 0) expect(overlaps(pop, corner)).toBe(false);
          expect(pop.right).toBeLessThanOrEqual(vw);
        },
      ),
    );
  });
  it("with nothing in the corner, the popover keeps the edge margins", () => {
    expect(popoverMaxWidth(1000, null)).toBe(1000 - 2 * EDGE_PX);
    expect(titleMaxWidth(1000)).toBe(1000 - 2 * EDGE_PX);
  });
});

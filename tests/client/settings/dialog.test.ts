/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  dialogKeyRoute,
  isSettingsKey,
  nextPanels,
  popoverKeyRoute,
  trapTab,
} from "../../../src/client/settings/dialog.js";
import type { PanelAction, Panels } from "../../../src/client/settings/dialog.js";
import { isFireKey, moveCursor } from "../../../src/client/board/keyboard.js";

const ACTIONS: PanelAction[] = [
  "open-dialog",
  "close-dialog",
  "toggle-dialog",
  "open-drawer",
  "close-drawer",
  "toggle-drawer",
  "open-info",
  "close-info",
  "toggle-info",
];
const NONE: Panels = { dialog: false, drawer: false, info: false };
const openCount = (s: Panels): number => Number(s.dialog) + Number(s.drawer) + Number(s.info);
describe("nextPanels (R8.21)", () => {
  it("opening the dialog closes the drawer, and the other way round", () => {
    expect(nextPanels({ ...NONE, drawer: true }, "open-dialog")).toEqual({
      ...NONE,
      dialog: true,
    });
    expect(nextPanels({ ...NONE, dialog: true }, "open-drawer")).toEqual({
      ...NONE,
      drawer: true,
    });
    expect(nextPanels({ ...NONE, drawer: true }, "toggle-dialog")).toEqual({
      ...NONE,
      dialog: true,
    });
    expect(nextPanels({ ...NONE, dialog: true }, "toggle-drawer")).toEqual({
      ...NONE,
      drawer: true,
    });
  });
  it("toggle-dialog closes an open dialog; close leaves the other alone", () => {
    expect(nextPanels({ ...NONE, dialog: true }, "toggle-dialog").dialog).toBe(false);
    expect(nextPanels({ ...NONE, dialog: true }, "close-dialog")).toEqual(NONE);
    expect(nextPanels({ ...NONE, drawer: true }, "close-dialog")).toEqual({
      ...NONE,
      drawer: true,
    });
  });
  it("opening the popover closes the dialog and the drawer", () => {
    expect(nextPanels({ ...NONE, dialog: true }, "open-info")).toEqual({ ...NONE, info: true });
    expect(nextPanels({ ...NONE, drawer: true }, "toggle-info")).toEqual({ ...NONE, info: true });
  });
  it("opening the dialog or the drawer closes the popover (i and s, R8.21)", () => {
    expect(nextPanels({ ...NONE, info: true }, "toggle-drawer")).toEqual({
      ...NONE,
      drawer: true,
    });
    expect(nextPanels({ ...NONE, info: true }, "open-dialog")).toEqual({ ...NONE, dialog: true });
  });
  it("a second (i) activation closes the popover; close-info leaves the others alone", () => {
    expect(nextPanels({ ...NONE, info: true }, "toggle-info")).toEqual(NONE);
    expect(nextPanels({ ...NONE, info: true }, "close-info")).toEqual(NONE);
    expect(nextPanels({ ...NONE, drawer: true }, "close-info")).toEqual({ ...NONE, drawer: true });
  });
  it("never has two open, and the last open action wins, for any sequence of actions", () => {
    fc.assert(
      fc.property(fc.array(fc.constantFrom(...ACTIONS), { maxLength: 40 }), (actions) => {
        let s: Panels = NONE;
        for (const a of actions) {
          const before = s;
          s = nextPanels(s, a);
          expect(openCount(s)).toBeLessThanOrEqual(1);
          const [verb, name] = a.split("-") as [string, keyof Panels];
          if (verb === "open") expect(s[name]).toBe(true);
          if (verb === "close") expect(s[name]).toBe(false);
          if (verb === "toggle") expect(s[name]).toBe(!before[name]);
        }
      }),
    );
  });
});
describe("dialog keys (R8.19-R8.21)", () => {
  it("Esc and s close the dialog", () => {
    expect(dialogKeyRoute("Escape")).toBe("close");
    expect(dialogKeyRoute("s")).toBe("close");
    expect(dialogKeyRoute("S")).toBe("close");
  });
  it("h and i do nothing", () => {
    expect(dialogKeyRoute("h")).toBe("ignore");
    expect(dialogKeyRoute("i")).toBe("ignore");
    expect(dialogKeyRoute("I")).toBe("ignore");
  });
  it("Space, Enter and arrows go to the dialog control only", () => {
    for (const k of [" ", "Enter", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"])
      expect(dialogKeyRoute(k)).toBe("control");
  });
  it("modified s leaves browser shortcuts alone", () => {
    expect(dialogKeyRoute("s", { ctrl: true })).toBe("control");
    expect(dialogKeyRoute("s", { meta: true })).toBe("control");
  });
  it("s opens the dialog only without modifiers", () => {
    expect(isSettingsKey("s")).toBe(true);
    expect(isSettingsKey("S")).toBe(true);
    expect(isSettingsKey("s", { ctrl: true })).toBe(false);
    expect(isSettingsKey("s", { meta: true })).toBe(false);
    expect(isSettingsKey("i")).toBe(false);
  });
  it("Space and Enter inside the dialog never fire a missile or move the crosshair", () => {
    // The board acts on a key only when routing hands it to the board. With the dialog open,
    // no key is ever routed to the board.
    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            fc.constantFrom(" ", "Enter", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"),
            fc.string({ maxLength: 3 }),
          ),
          { maxLength: 50 },
        ),
        (keys) => {
          let fired = 0;
          let moved = 0;
          for (const k of keys) {
            const route = dialogKeyRoute(k);
            expect(["close", "ignore", "control"]).toContain(route);
            const reachesBoard = (route as string) === "board";
            if (reachesBoard && isFireKey(k)) fired++;
            if (reachesBoard && moveCursor({ x: 10, y: 10 }, k, 100, 100)) moved++;
          }
          expect(fired).toBe(0);
          expect(moved).toBe(0);
        },
      ),
    );
  });
});
describe("popover keys (R8.21, R8.27, R8.28)", () => {
  it("Esc closes the popover", () => {
    expect(popoverKeyRoute("Escape")).toBe("close");
  });
  it("i and s open their panel; h toggles Halloween mode", () => {
    expect(popoverKeyRoute("i")).toBe("drawer");
    expect(popoverKeyRoute("I")).toBe("drawer");
    expect(popoverKeyRoute("s")).toBe("dialog");
    expect(popoverKeyRoute("h")).toBe("halloween");
  });
  it("arrows, Space and Enter stay on the popover", () => {
    for (const k of [" ", "Enter", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"])
      expect(popoverKeyRoute(k)).toBe("stay");
  });
  it("modified keys leave browser shortcuts alone", () => {
    expect(popoverKeyRoute("i", { meta: true })).toBe("stay");
    expect(popoverKeyRoute("s", { ctrl: true })).toBe("stay");
  });
  it("no key on the popover ever fires a missile or moves the crosshair", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            fc.constantFrom(" ", "Enter", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"),
            fc.string({ maxLength: 3 }),
          ),
          { maxLength: 50 },
        ),
        (keys) => {
          let fired = 0;
          let moved = 0;
          for (const k of keys) {
            const route = popoverKeyRoute(k);
            expect(["close", "drawer", "dialog", "halloween", "stay"]).toContain(route);
            const reachesBoard = (route as string) === "board";
            if (reachesBoard && isFireKey(k)) fired++;
            if (reachesBoard && moveCursor({ x: 10, y: 10 }, k, 100, 100)) moved++;
          }
          expect(fired).toBe(0);
          expect(moved).toBe(0);
        },
      ),
    );
  });
});
describe("trapTab (R8.19)", () => {
  it("wraps forward and backward", () => {
    expect(trapTab(0, 3, false)).toBe(1);
    expect(trapTab(2, 3, false)).toBe(0);
    expect(trapTab(0, 3, true)).toBe(2);
    expect(trapTab(1, 3, true)).toBe(0);
  });
  it("pulls focus from outside back in", () => {
    expect(trapTab(-1, 3, false)).toBe(0);
    expect(trapTab(-1, 3, true)).toBe(2);
  });
  it("always lands inside the dialog", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -5, max: 20 }),
        fc.integer({ min: 1, max: 15 }),
        fc.boolean(),
        (i, n, shift) => {
          const next = trapTab(i, n, shift);
          expect(next).toBeGreaterThanOrEqual(0);
          expect(next).toBeLessThan(n);
        },
      ),
    );
  });
  it("returns -1 with nothing to focus", () => {
    expect(trapTab(0, 0, false)).toBe(-1);
  });
});
describe("index.html layout (R8.4, R8.18, R8.19)", () => {
  const html = readFileSync(
    fileURLToPath(new URL("../../../src/client/index.html", import.meta.url)),
    "utf8",
  );
  const dialogStart = html.indexOf('<dialog id="settings"');
  const dialogEnd = html.indexOf("</dialog>");
  const inside = html.slice(dialogStart, dialogEnd);
  const outside = html.slice(0, dialogStart) + html.slice(dialogEnd);
  it("has a labelled settings dialog", () => {
    expect(dialogStart).toBeGreaterThan(-1);
    expect(inside).toMatch(/aria-labelledby="settings-title"/);
    expect(inside).toMatch(/id="settings-title"/);
  });
  it("holds every display and sound control, with ids unchanged", () => {
    for (const id of [
      "auto-defense",
      "high-contrast",
      "reduced-motion",
      "volume",
      "hum",
      "auto-detonation-sound",
    ]) {
      expect(inside).toContain(`id="${id}"`);
      expect(outside).not.toContain(`id="${id}"`);
    }
  });
  it("keeps the mute button on screen beside the gear", () => {
    expect(inside).not.toContain('id="mute"');
    const bar = outside.slice(outside.indexOf('<div id="topbar">'));
    const mute = bar.indexOf('id="mute"');
    const gear = bar.indexOf('id="settings-open"');
    expect(mute).toBeGreaterThan(-1);
    expect(gear).toBeGreaterThan(mute);
    expect(bar.slice(0, bar.indexOf("</div>"))).toContain('id="settings-open"');
  });
  it("labels the gear for assistive technology", () => {
    expect(outside).toMatch(/id="settings-open"[\s\S]*?aria-label="Settings"/);
  });
});

/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  ATTRACT_CYCLE_MS,
  attractInput,
  attractTick,
  attractView,
  createAttract,
  isAttractInput,
} from "../../../src/client/settings/attract.js";
import type { AttractState } from "../../../src/client/settings/attract.js";
import { nextPanels } from "../../../src/client/settings/dialog.js";
import type { Panels } from "../../../src/client/settings/dialog.js";
import { ATTRACT_HIDE_MS, ATTRACT_IDLE_MS, ATTRACT_SHOW_MS } from "../../../src/client/tuning.js";

const inShowWindow = (elapsed: number): boolean => elapsed % ATTRACT_CYCLE_MS < ATTRACT_SHOW_MS;
const time = fc.integer({ min: 0, max: 10 * 60 * 1000 });
const start = fc.integer({ min: 0, max: 1_000_000 });

describe("attract constants (R8.31, R8.32)", () => {
  it("show 10 s, hide 20 s, restart after 60 s", () => {
    expect(ATTRACT_SHOW_MS).toBe(10000);
    expect(ATTRACT_HIDE_MS).toBe(20000);
    expect(ATTRACT_IDLE_MS).toBe(60000);
    expect(ATTRACT_CYCLE_MS).toBe(30000);
  });
});

describe("attract cycle timing (R8.31)", () => {
  it("from page load with no input, shows exactly in the first 10 s of each 30 s", () => {
    fc.assert(
      fc.property(start, time, (t0, dt) => {
        const v = attractView(t0 + dt, t0, null, false);
        expect(v.on).toBe(true);
        expect(v.show).toBe(inShowWindow(dt));
      }),
    );
  });
  it("shows on load, hides at 10 s, shows again at 30 s", () => {
    expect(attractView(0, 0, null, false).show).toBe(true);
    expect(attractView(9999, 0, null, false).show).toBe(true);
    expect(attractView(10000, 0, null, false).show).toBe(false);
    expect(attractView(29999, 0, null, false).show).toBe(false);
    expect(attractView(30000, 0, null, false).show).toBe(true);
  });
});

describe("attract ends on input and restarts after idle (R8.32)", () => {
  it("is off for 60 s after any input", () => {
    fc.assert(
      fc.property(start, time, fc.integer({ min: 0, max: ATTRACT_IDLE_MS - 1 }), (t0, ti, d) => {
        const v = attractView(t0 + ti + d, t0, t0 + ti, false);
        expect(v).toEqual({ on: false, show: false });
      }),
    );
  });
  it("starts again exactly 60 s after the last input, with the same cycle", () => {
    fc.assert(
      fc.property(start, time, time, (t0, ti, d) => {
        const last = t0 + ti;
        const v = attractView(last + ATTRACT_IDLE_MS + d, t0, last, false);
        expect(v.on).toBe(true);
        expect(v.show).toBe(inShowWindow(d));
      }),
    );
  });
  it("a click or key closes a popover attract mode opened", () => {
    fc.assert(
      fc.property(
        start,
        fc.constantFrom("pointerdown", "keydown"),
        fc.integer({ min: 0, max: ATTRACT_SHOW_MS - 1 }),
        (t0, type, d) => {
          const opened = attractTick(createAttract(t0), t0 + d, false, false);
          expect(opened.command).toBe("open-info");
          const step = attractInput(opened.state, type, t0 + d, false, true);
          expect(step.command).toBe("close-info");
          expect(step.state.lastInputAt).toBe(t0 + d);
          // And it stays closed until the idle wait is over.
          const later = attractTick(step.state, t0 + d + ATTRACT_IDLE_MS - 1, false, false);
          expect(later.command).toBeNull();
        },
      ),
    );
  });
  it("input on the popover or the (i) button keeps the popover open and hands it to the user", () => {
    const opened = attractTick(createAttract(0), 0, false, false);
    const step = attractInput(opened.state, "pointerdown", 500, true, true);
    expect(step.command).toBeNull();
    expect(step.state.owned).toBe(false);
    // Attract mode is over, so its hide window does not close the user's popover.
    expect(attractTick(step.state, ATTRACT_SHOW_MS + 500, false, true).command).toBeNull();
  });
  it("input never closes a popover the user opened", () => {
    fc.assert(
      fc.property(fc.constantFrom("pointerdown", "keydown"), fc.boolean(), (type, onPopover) => {
        const s: AttractState = { startedAt: 0, lastInputAt: 100, owned: false };
        expect(attractInput(s, type, 200, onPopover, true).command).toBeNull();
      }),
    );
  });
});

describe("attract waits while the drawer or dialog is open (R8.33)", () => {
  it("never shows while blocked", () => {
    fc.assert(
      fc.property(start, time, fc.option(time, { nil: null }), (t0, dt, last) => {
        const v = attractView(t0 + dt, t0, last === null ? null : t0 + last, true);
        expect(v.show).toBe(false);
      }),
    );
  });
  it("never opens the popover while the drawer or dialog is open, for any run", () => {
    type Step =
      | { kind: "tick"; dt: number }
      | { kind: "input"; dt: number; type: string; onPopover: boolean }
      | { kind: "user"; action: "open-dialog" | "open-drawer" | "close-dialog" | "close-drawer" };
    const step: fc.Arbitrary<Step> = fc.oneof(
      fc.record({ kind: fc.constant("tick" as const), dt: fc.integer({ min: 0, max: 15000 }) }),
      fc.record({
        kind: fc.constant("input" as const),
        dt: fc.integer({ min: 0, max: 15000 }),
        type: fc.constantFrom("pointerdown", "keydown", "pointermove"),
        onPopover: fc.boolean(),
      }),
      fc.record({
        kind: fc.constant("user" as const),
        action: fc.constantFrom(
          "open-dialog" as const,
          "open-drawer" as const,
          "close-dialog" as const,
          "close-drawer" as const,
        ),
      }),
    );
    fc.assert(
      fc.property(fc.array(step, { maxLength: 60 }), (steps) => {
        let now = 0;
        let a = createAttract(now);
        let panels: Panels = { dialog: false, drawer: false, info: false };
        for (const s of steps) {
          if (s.kind === "user") {
            panels = nextPanels(panels, s.action);
            continue;
          }
          now += s.dt;
          const blocked = panels.dialog || panels.drawer;
          const r =
            s.kind === "tick"
              ? attractTick(a, now, blocked, panels.info)
              : attractInput(a, s.type, now, s.onPopover, panels.info);
          if (blocked) expect(r.command).not.toBe("open-info");
          expect([null, "open-info", "close-info"]).toContain(r.command);
          if (r.command) panels = nextPanels(panels, r.command);
          a = r.state;
          expect(Number(panels.dialog) + Number(panels.drawer) + Number(panels.info)).toBeLessThan(
            2,
          );
        }
      }),
    );
  });
});

describe("pointer movement is not input (R8.32)", () => {
  it("only pointerdown and keydown count", () => {
    expect(isAttractInput("pointerdown")).toBe(true);
    expect(isAttractInput("keydown")).toBe(true);
    for (const t of ["pointermove", "pointerover", "pointerout", "mousemove", "wheel"])
      expect(isAttractInput(t)).toBe(false);
  });
  it("any amount of pointer movement leaves attract mode running and the popover as it was", () => {
    fc.assert(
      fc.property(
        start,
        fc.array(fc.integer({ min: 0, max: 5000 }), { maxLength: 30 }),
        fc.boolean(),
        (t0, moves, onPopover) => {
          let a = attractTick(createAttract(t0), t0, false, false).state;
          let now = t0;
          for (const dt of moves) {
            now += dt;
            const r = attractInput(a, "pointermove", now, onPopover, true);
            expect(r.command).toBeNull();
            expect(r.state).toEqual(a);
            a = r.state;
          }
          expect(attractView(now, a.startedAt, a.lastInputAt, false).on).toBe(true);
        },
      ),
    );
  });
});

describe("attract mode reads nothing and touches nothing else (R8.30, R8.33)", () => {
  const src = readFileSync(
    fileURLToPath(new URL("../../../src/client/settings/attract.ts", import.meta.url)),
    "utf8",
  )
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");
  it("imports only the tuning constants", () => {
    const imports = [...src.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1]);
    expect(imports).toEqual(["../tuning.js"]);
  });
  it("never moves focus, starts audio or writes a live region", () => {
    expect(src).not.toMatch(/\.focus\(|audio|aria-live|document|window/);
  });
});

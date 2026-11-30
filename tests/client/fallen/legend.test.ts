/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  LEGEND_ICON_PX,
  LEGEND_ROWS,
  createLegend,
  drawLegendIcon,
  legendVisible,
} from "../../../src/client/fallen/legend.js";
import type { LegendIcon } from "../../../src/client/fallen/legend.js";

/** A canvas 2D context that records calls, enough for the sprite code. */
function fakeCtx(): {
  ctx: CanvasRenderingContext2D;
  calls: string[];
  fills: string[];
  scales: number[][];
} {
  const calls: string[] = [];
  const fills: string[] = [];
  const scales: number[][] = [];
  const target: Record<string, unknown> = {};
  const ctx = new Proxy(target, {
    get: (t, k) => {
      if (typeof k !== "string") return undefined;
      if (k in t) return t[k];
      return (...a: number[]) => {
        calls.push(k);
        if (k === "scale") scales.push(a);
        if (k === "fill" || k === "fillRect") fills.push(String(t.fillStyle));
      };
    },
    set: (t, k, v) => {
      t[k as string] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls, fills, scales };
}

function fakeRoot(): { root: HTMLElement; painted: () => number } {
  let painted = 0;
  const canvas = (icon: LegendIcon) => ({
    width: LEGEND_ICON_PX,
    height: LEGEND_ICON_PX,
    dataset: { icon },
    getContext: () => {
      painted++;
      return fakeCtx().ctx;
    },
  });
  const canvases = [canvas("bucket"), canvas("candy")];
  const root = { hidden: true, querySelectorAll: () => canvases } as unknown as HTMLElement;
  return { root, painted: () => painted };
}

describe("Halloween legend", () => {
  it("shows only with Halloween mode on", () => {
    expect(legendVisible(true)).toBe(true);
    expect(legendVisible(false)).toBe(false);
    const { root } = fakeRoot();
    const legend = createLegend(root);
    fc.assert(
      fc.property(fc.array(fc.boolean(), { minLength: 1, maxLength: 20 }), (flags) => {
        for (const on of flags) {
          legend.setEnabled(on);
          expect(root.hidden).toBe(!on);
        }
      }),
    );
  });

  it("paints its icons once, the first time it is shown, and never while off", () => {
    const { root, painted } = fakeRoot();
    const legend = createLegend(root);
    legend.setEnabled(false);
    expect(painted()).toBe(0);
    legend.setEnabled(true);
    expect(painted()).toBe(2);
    legend.setEnabled(false);
    legend.setEnabled(true);
    expect(painted()).toBe(2);
  });

  it("has two rows: the pumpkin bucket and the candy corn", () => {
    expect(LEGEND_ROWS).toEqual([
      { icon: "bucket", label: "Halloween bag (query)" },
      { icon: "candy", label: "Candy-corn (missile)" },
    ]);
  });

  it("draws each icon with the board's sprite code", () => {
    const bucket = fakeCtx();
    drawLegendIcon(bucket.ctx, "bucket", 16, 16);
    expect(bucket.fills).toContain("#e07a1f");
    const candy = fakeCtx();
    drawLegendIcon(candy.ctx, "candy", 16, 16);
    expect(candy.fills).toEqual(["#ffd23f", "#ff8c1a", "#fffaf0"]);
  });

  it("draws the icons at 24 px, scaled up from the board sprite", () => {
    expect(LEGEND_ICON_PX).toBe(24);
    for (const icon of ["bucket", "candy"] as const) {
      const f = fakeCtx();
      drawLegendIcon(f.ctx, icon, LEGEND_ICON_PX, LEGEND_ICON_PX);
      expect(f.scales).toEqual([[1.5, 1.5]]);
      expect(f.calls.filter((c) => c === "save").length).toBe(
        f.calls.filter((c) => c === "restore").length,
      );
    }
  });
});

describe("index.html legend markup", () => {
  const html = readFileSync(
    fileURLToPath(new URL("../../../src/client/index.html", import.meta.url)),
    "utf8",
  );
  const rule = (selector: string): string => {
    const m = html.match(new RegExp(`\\n\\s*${selector} \\{([^}]*)\\}`));
    expect(m, selector).not.toBeNull();
    return m![1];
  };

  it("shows the two labels, in the order of LEGEND_ROWS, starting hidden", () => {
    const ul = html.match(/<ul id="legend" hidden>([\s\S]*?)<\/ul>/);
    expect(ul).not.toBeNull();
    const labels = [...ul![1].matchAll(/<span>([^<]*)<\/span>/g)].map((m) => m[1]);
    expect(labels).toEqual(LEGEND_ROWS.map((r) => r.label));
    const icons = [...ul![1].matchAll(/data-icon="(\w+)" width="(\d+)" height="(\d+)"/g)];
    expect(icons.map((m) => m[1])).toEqual(LEGEND_ROWS.map((r) => r.icon));
    for (const m of icons) {
      expect(Number(m[2])).toBe(LEGEND_ICON_PX);
      expect(Number(m[3])).toBe(LEGEND_ICON_PX);
    }
  });

  it("has no box, 24 px icons and label text smaller than the icon", () => {
    const legend = rule("#legend");
    expect(legend).not.toMatch(/background/);
    expect(legend).not.toMatch(/border/);
    expect(legend).toMatch(/text-shadow/);
    expect(legend).toMatch(/pointer-events: none/);
    const font = legend.match(/font: bold (\d+)px/);
    expect(Number(font![1])).toBeLessThan(LEGEND_ICON_PX);
    const canvas = rule("#legend canvas");
    expect(canvas).toMatch(/width: 24px/);
    expect(canvas).toMatch(/height: 24px/);
    expect(html).not.toMatch(/body\.hc #legend/);
  });

  it("gives the Whacked! panel a 0.3 background, high contrast unchanged", () => {
    expect(rule("#fallen")).toMatch(/background: rgba\(2, 8, 5, 0\.3\);/);
    expect(rule("body\\.hc #fallen")).toMatch(/background: rgba\(0, 0, 0, 0\.85\);/);
  });
});

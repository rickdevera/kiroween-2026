/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { CANDY_CORN_LENGTH_PX, drawCandyCorn, drawPumpkinBucket } from "../board/draw.js";
/**
 * Halloween legend: two static rows in the lower-left corner naming the two Halloween sprites.
 * Each icon is drawn with the board's own sprite code. It is shown only with Halloween mode on,
 * has no animation, and reads and changes no statistic, score or Threat Level.
 */
export type LegendIcon = "bucket" | "candy";
export const LEGEND_ROWS: readonly { icon: LegendIcon; label: string }[] = [
  { icon: "bucket", label: "Halloween bag (query)" },
  { icon: "candy", label: "Candy-corn (missile)" },
];
/** Whether the legend shows. Only with Halloween mode on. */
export function legendVisible(halloween: boolean): boolean {
  return halloween;
}
/** Legend icon size in CSS and canvas pixels. */
export const LEGEND_ICON_PX = 24;
/** The board sprites fit a box this size; the legend scales that box up to the icon size. */
const SPRITE_BOX_PX = 16;
/** Draw one legend icon centered on a canvas of size w by h, scaled from the board sprite. */
export function drawLegendIcon(
  ctx: CanvasRenderingContext2D,
  icon: LegendIcon,
  w: number,
  h: number,
): void {
  ctx.clearRect(0, 0, w, h);
  const scale = Math.min(w, h) / SPRITE_BOX_PX;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(scale, scale);
  if (icon === "bucket") {
    drawPumpkinBucket(ctx, 0, 0);
  } else {
    // Tip up, centered: the tip sits half a length above the middle.
    drawCandyCorn(ctx, 0, -CANDY_CORN_LENGTH_PX / 2, -Math.PI / 2);
  }
  ctx.restore();
}
export interface Legend {
  setEnabled: (on: boolean) => void;
}
/** Legend DOM. Icons are canvases marked data-icon="bucket" or data-icon="candy". */
export function createLegend(root: HTMLElement): Legend {
  let painted = false;
  const paint = (): void => {
    for (const canvas of Array.from(
      root.querySelectorAll<HTMLCanvasElement>("canvas[data-icon]"),
    )) {
      const icon = canvas.dataset.icon;
      if (icon !== "bucket" && icon !== "candy") continue;
      const ctx = canvas.getContext("2d");
      if (ctx) drawLegendIcon(ctx, icon, canvas.width, canvas.height);
    }
    painted = true;
  };
  return {
    setEnabled: (on) => {
      const show = legendVisible(on);
      root.hidden = !show;
      if (show && !painted) paint();
    },
  };
}

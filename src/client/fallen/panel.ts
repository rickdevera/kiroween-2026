/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { drawZombie } from "../board/draw.js";
import type { Destruction } from "../board/types.js";
import type { FaceCache } from "../faces/faces.js";
import type { FlashBudget } from "../status/flashBudget.js";
import { FALLEN_CELL_PX } from "../tuning.js";
import { cellFlash, countText, createFallen, recordDestroyed, stepFallen } from "./timing.js";
/**
 * The Whacked! panel DOM (R12.1, R12.6, R12.7, R12.9). One element at the left edge: the title
 * "Whacked!", a grid with one cell per manifest face (its face and its 3-digit count), and the
 * "Confirmed hits" count. All counting is in timing.ts; this file only paints. Every cell is at
 * full opacity; a changed cell may brighten briefly. It receives face indexes, never a domain.
 */
export interface FallenPanel {
  /** The zombies the board destroyed this frame, at wall time now. */
  record: (destroyed: readonly Destruction[], now: number) => void;
  /** Advance and paint at wall time now. */
  frame: (now: number, reducedMotion: boolean) => void;
  /** Halloween mode on or off. Off hides the panel; the counts keep counting (R12.1, R12.2). */
  setEnabled: (on: boolean) => void;
  getConfirmedHits: () => number;
}
/** The panel title (R12.1). */
export const FALLEN_TITLE = "Whacked!";
/** The Confirmed hits text (R12.7). */
export function confirmedHitsText(n: number): string {
  return "Confirmed hits: " + n;
}
/** Canvas backing pixels per CSS pixel, so the 40px faces stay sharp on dense screens. */
const BACKING_SCALE = 2;
interface Cell {
  canvas: HTMLCanvasElement;
  count: HTMLElement;
  /** Flash strength last painted, so a cell is repainted only when it changes. */
  painted: number;
}
export function createFallenPanel(
  root: HTMLElement,
  faces: FaceCache | undefined,
  budget: FlashBudget | undefined,
): FallenPanel {
  const faceCount = faces?.count ?? 0;
  const state = createFallen(faceCount);
  const grid = root.querySelector<HTMLElement>("[data-grid]");
  const count = root.querySelector<HTMLElement>("[data-count]");
  const cells: Cell[] = [];
  if (grid) {
    grid.replaceChildren();
    for (let i = 0; i < faceCount; i++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      const canvas = document.createElement("canvas");
      canvas.width = FALLEN_CELL_PX * BACKING_SCALE;
      canvas.height = FALLEN_CELL_PX * BACKING_SCALE;
      canvas.setAttribute("aria-hidden", "true");
      const text = document.createElement("span");
      text.textContent = countText(0);
      cell.append(canvas, text);
      grid.append(cell);
      cells.push({ canvas, count: text, painted: -1 });
    }
  }
  let enabled = !root.hidden;
  let shownCount = -1;
  /** Paint one cell's face (or the R4.8 default face), brightened by `flash` below full white. */
  const paintFace = (i: number, flash: number): void => {
    const c = cells[i];
    const ctx = c?.canvas.getContext("2d");
    if (!c || !ctx) return;
    const w = c.canvas.width;
    const h = c.canvas.height;
    ctx.clearRect(0, 0, w, h);
    const img = faces?.imageFor(i);
    if (img && img.width > 0 && img.height > 0) {
      const scale = Math.min(w / img.width, h / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    } else {
      drawZombie(ctx, w / 2, h / 2, Math.min(w, h) * 0.35);
    }
    if (flash > 0) {
      // Brighten only the face's own pixels, by at most FALLEN_FLASH_PEAK: never full white.
      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = "rgba(255,248,225," + flash + ")";
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    c.painted = flash;
  };
  const paintCount = (): void => {
    if (count && shownCount !== state.confirmedHits) {
      shownCount = state.confirmedHits;
      count.textContent = confirmedHitsText(shownCount);
    }
  };
  paintCount();
  return {
    record: (destroyed, now) => {
      for (const d of destroyed) recordDestroyed(state, d.faceIndex, now);
    },
    frame: (now, reducedMotion) => {
      const step = stepFallen(state, now, reducedMotion, budget, enabled);
      for (const i of step.changed) {
        const c = cells[i];
        if (c) c.count.textContent = countText(state.counts[i] ?? 0);
      }
      paintCount();
      if (!enabled) return;
      for (let i = 0; i < cells.length; i++) {
        const flash = reducedMotion ? 0 : cellFlash(state, i, now);
        if (cells[i]?.painted !== flash) paintFace(i, flash);
      }
    },
    setEnabled: (on) => {
      enabled = on;
      root.hidden = !on;
    },
    getConfirmedHits: () => state.confirmedHits,
  };
}

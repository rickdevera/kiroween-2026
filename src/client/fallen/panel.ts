/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { drawZombie } from "../board/draw.js";
import type { Destruction } from "../board/types.js";
import type { FaceCache } from "../faces/faces.js";
import type { FlashBudget } from "../status/flashBudget.js";
import { clearFallen, createFallen, fallenView, recordDestroyed, stepFallen } from "./timing.js";
import type { FallenLayer } from "./timing.js";
/**
 * The Fallen panel DOM (R12.1, R12.6, R12.7, R12.9). One element lower left with two stacked
 * face canvases for the crossfade and the "Confirmed hits" count. All timing is in timing.ts;
 * this file only paints what fallenView returns. It receives face indexes, never a domain.
 */
export interface FallenPanel {
  /** The zombies the board destroyed this frame, at wall time now. */
  record: (destroyed: readonly Destruction[], now: number) => void;
  /** Advance and paint at wall time now. */
  frame: (now: number, reducedMotion: boolean) => void;
  /** Halloween mode on or off. Off hides the panel and clears its faces (R12.1). */
  setEnabled: (on: boolean) => void;
  getConfirmedHits: () => number;
}
/** The count text (R12.7). The only text on the panel. */
export function confirmedHitsText(n: number): string {
  return "Confirmed hits: " + n;
}
interface LayerPaint {
  key: number | undefined;
  flash: number;
}
export function createFallenPanel(
  root: HTMLElement,
  faces: FaceCache | undefined,
  budget: FlashBudget | undefined,
): FallenPanel {
  const state = createFallen();
  const layers = Array.from(root.querySelectorAll<HTMLCanvasElement>("canvas"));
  const count = root.querySelector<HTMLElement>("[data-count]");
  const painted: LayerPaint[] = layers.map(() => ({ key: undefined, flash: 0 }));
  let enabled = !root.hidden;
  let shownCount = -1;
  const paintFace = (canvas: HTMLCanvasElement, layer: FallenLayer): void => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const img = faces?.imageFor(layer.faceIndex);
    if (img && img.width > 0 && img.height > 0) {
      const scale = Math.min(w / img.width, h / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    } else {
      drawZombie(ctx, w / 2, h / 2, Math.min(w, h) * 0.35);
    }
    if (layer.flash > 0) {
      // Brighten only the face's own pixels, by at most FALLEN_FLASH_PEAK: never full white.
      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = "rgba(255,248,225," + layer.flash + ")";
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  };
  /** Which canvas holds the incoming face. The other holds the outgoing one. */
  let front = 0;
  const paintCount = (): void => {
    if (count && shownCount !== state.confirmedHits) {
      shownCount = state.confirmedHits;
      count.textContent = confirmedHitsText(shownCount);
    }
  };
  paintCount();
  return {
    record: (destroyed, now) => {
      for (const d of destroyed) recordDestroyed(state, d.faceIndex, now, enabled);
    },
    frame: (now, reducedMotion) => {
      paintCount();
      if (!enabled || layers.length < 2) return;
      stepFallen(state, now, reducedMotion, budget);
      const view = fallenView(state, now);
      const inc = view.incoming;
      if (inc && painted[front]?.key !== inc.key) front = 1 - front;
      const back = 1 - front;
      const pairs: [number, FallenLayer | undefined][] = [
        [front, inc],
        [back, view.outgoing],
      ];
      for (const [i, layer] of pairs) {
        const canvas = layers[i];
        const p = painted[i];
        if (!canvas || !p) continue;
        canvas.style.opacity = String(layer ? layer.opacity : 0);
        if (layer && (p.key !== layer.key || p.flash !== layer.flash)) {
          paintFace(canvas, layer);
          p.key = layer.key;
          p.flash = layer.flash;
        }
      }
    },
    setEnabled: (on) => {
      enabled = on;
      root.hidden = !on;
      if (!on) {
        clearFallen(state);
        for (const c of layers) c.style.opacity = "0";
      }
    },
    getConfirmedHits: () => state.confirmedHits,
  };
}

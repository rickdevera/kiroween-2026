/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { createBoard } from "./board/board.js";
import { startHarness } from "./board/harness.js";
import type { BoardEvent } from "./board/types.js";
import { createBrowserFaceCache } from "./faces/faceAssets.js";
import { createInsights, recordInsight } from "./insights/insights.js";
import { createInsightPanel } from "./insights/panel.js";

const canvas = document.getElementById("board");
const panelRoot = document.getElementById("insights");
if (canvas instanceof HTMLCanvasElement && panelRoot) {
  canvas.width = 1280;
  canvas.height = 640;
  const store = createInsights();
  const panel = createInsightPanel(panelRoot, store);
  setInterval(panel.refresh, 1000);
  createBrowserFaceCache()
    .then((faces) => createBoard(canvas, undefined, faces))
    .then((board) => {
      board.setOnSelect((id) => panel.showId(id));
      const feed = (ev: BoardEvent): void => {
        recordInsight(store, ev);
        board.pushEvent(ev);
      };
      const toggle = document.getElementById("auto-defense");
      if (toggle instanceof HTMLInputElement) {
        toggle.checked = true;
        toggle.addEventListener("change", () => board.setAutoDefense(toggle.checked));
      }
      const contrast = document.getElementById("high-contrast");
      if (contrast instanceof HTMLInputElement) {
        // Starts from the OS preference. Once the user touches the box, their choice wins.
        contrast.checked = window.matchMedia("(prefers-contrast: more)").matches;
        const applyContrast = (): void => {
          board.setHighContrast(contrast.checked);
          document.body.classList.toggle("hc", contrast.checked);
        };
        contrast.addEventListener("change", applyContrast);
        if (contrast.checked) applyContrast();
      }
      const motion = document.getElementById("reduced-motion");
      if (motion instanceof HTMLInputElement) {
        // Starts from the OS preference. Once the user touches the box, their choice wins.
        motion.checked = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        motion.addEventListener("change", () => {
          board.setReducedMotion(motion.checked);
          document.body.classList.toggle("calm", motion.checked);
        });
        document.body.classList.toggle("calm", motion.checked);
      }
      // Dev-only synthetic feed. Backend stream wiring is a later phase.
      if (import.meta.env.DEV) startHarness({ pushEvent: feed });
    })
    .catch((err: unknown) => console.error("board failed to start", err));
}

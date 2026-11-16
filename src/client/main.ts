/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { createBoard } from "./board/board.js";
import { startHarness } from "./board/harness.js";

const canvas = document.getElementById("board");
if (canvas instanceof HTMLCanvasElement) {
  canvas.width = 1280;
  canvas.height = 640;
  createBoard(canvas)
    .then((board) => {
      const toggle = document.getElementById("auto-defense");
      if (toggle instanceof HTMLInputElement) {
        toggle.checked = false;
        toggle.addEventListener("change", () => board.setAutoDefense(toggle.checked));
      }
      // Dev-only synthetic feed. Backend stream wiring is a later phase.
      if (import.meta.env.DEV) startHarness(board);
    })
    .catch((err: unknown) => console.error("board failed to start", err));
}

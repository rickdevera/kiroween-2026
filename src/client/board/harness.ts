/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import type { Board } from "./board.js";

const SAMPLE_ORIGINS = [
  { lat: 37.4, lon: -122.1 },
  { lat: 51.5, lon: -0.1 },
  { lat: 35.7, lon: 139.7 },
  { lat: 55.8, lon: 37.6 },
  { lat: -23.5, lon: -46.6 },
  { lat: 1.35, lon: 103.8 },
  { lat: -33.9, lon: 151.2 },
  { lat: 30.0, lon: -30.0 },
];

/** Dev-only: feeds synthetic events to the board, with an occasional burst. */
export function startHarness(board: Board): () => void {
  let n = 0;
  const emit = (): void => {
    const o = SAMPLE_ORIGINS[Math.floor(Math.random() * SAMPLE_ORIGINS.length)];
    if (!o) return;
    n += 1;
    board.pushEvent({
      id: "dev-" + n,
      status: Math.random() < 0.7 ? "blocked" : "allowed",
      origin: o,
    });
  };
  const steady = setInterval(emit, 400);
  const burst = setInterval(() => {
    for (let i = 0; i < 400; i++) emit();
  }, 15000);
  return () => {
    clearInterval(steady);
    clearInterval(burst);
  };
}

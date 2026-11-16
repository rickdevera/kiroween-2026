/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import topoUrl from "../../../data/world-land-110m.json?url";
import type { Topology } from "topojson-specification";
import { drawHorde, drawHouse, drawObject, landRings, renderBasemap } from "./draw.js";
import { createState, DEFAULT_CONFIG, enqueue, step } from "./queue.js";
import type { BoardConfig, BoardEvent } from "./types.js";

export interface Board {
  /** Feed an event to the board. */
  pushEvent: (ev: BoardEvent) => void;
  stop: () => void;
}

/** Create a board on the canvas. Loads the basemap once, then animates frames on top. */
export async function createBoard(
  canvas: HTMLCanvasElement,
  config: BoardConfig = DEFAULT_CONFIG,
): Promise<Board> {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D not available");
  const res = await fetch(topoUrl);
  const topology = (await res.json()) as Topology;
  const rings = landRings(topology);
  let basemap = renderBasemap(rings, canvas.width, canvas.height);
  const state = createState();
  let raf = 0;
  let last = performance.now();

  const frame = (now: number): void => {
    const dt = now - last;
    last = now;
    if (basemap.width !== canvas.width || basemap.height !== canvas.height) {
      basemap = renderBasemap(rings, canvas.width, canvas.height);
    }
    step(state, dt, config);
    ctx.drawImage(basemap, 0, 0);
    for (const o of state.active) drawObject(ctx, o, canvas.width, canvas.height);
    drawHouse(ctx, canvas.width, canvas.height);
    drawHorde(ctx, state.horde, canvas.width, canvas.height);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return {
    pushEvent: (ev) => enqueue(state, ev, config),
    stop: () => cancelAnimationFrame(raf),
  };
}

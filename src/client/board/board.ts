/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import topoUrl from "../../../data/world-land-110m.json?url";
import type { Topology } from "topojson-specification";
import { fireMissile, stepDefense } from "./defense.js";
import {
  drawHorde,
  drawHouse,
  drawHud,
  drawMissile,
  drawObject,
  landRings,
  renderBasemap,
} from "./draw.js";
import { createState, DEFAULT_CONFIG, enqueue, step } from "./queue.js";
import { createStatus, recordEvent, recordScore, snapshot, statusLines } from "../status/status.js";
import type { BoardConfig, BoardEvent } from "./types.js";

export interface Board {
  /** Feed an event to the board. */
  pushEvent: (ev: BoardEvent) => void;
  /** Turn auto-defense on or off. Default on. Auto-detonation and manual fire work either way. */
  setAutoDefense: (on: boolean) => void;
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
  const status = createStatus();
  let auto = true;
  let syncedScore = 0;
  // Existing reduced-motion signal: the browser preference. Read live so a change applies at once.
  const motionQuery =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : undefined;
  let raf = 0;
  let last = performance.now();

  const frame = (now: number): void => {
    const dt = now - last;
    last = now;
    if (basemap.width !== canvas.width || basemap.height !== canvas.height) {
      basemap = renderBasemap(rings, canvas.width, canvas.height);
    }
    step(state, dt, config);
    stepDefense(state, dt, canvas.width, canvas.height, auto);
    recordScore(status, state.score - syncedScore);
    syncedScore = state.score;
    ctx.drawImage(basemap, 0, 0);
    for (const o of state.active)
      drawObject(ctx, o, canvas.width, canvas.height, motionQuery?.matches ?? false);
    drawHouse(ctx, canvas.width, canvas.height);
    drawHorde(ctx, state.horde, canvas.width, canvas.height);
    for (const m of state.missiles) drawMissile(ctx, m);
    drawHud(ctx, statusLines(snapshot(status, Date.now()), auto));
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  // Click or tap fires a missile at that point. Client-side only; no network call.
  const onPointerDown = (e: PointerEvent): void => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    fireMissile(
      state,
      {
        x: ((e.clientX - rect.left) * canvas.width) / rect.width,
        y: ((e.clientY - rect.top) * canvas.height) / rect.height,
      },
      canvas.width,
      canvas.height,
    );
  };
  canvas.addEventListener("pointerdown", onPointerDown);
  return {
    pushEvent: (ev) => {
      recordEvent(status, Date.now(), ev.status);
      enqueue(state, ev, config);
    },
    setAutoDefense: (on) => {
      auto = on;
    },
    stop: () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", onPointerDown);
    },
  };
}

/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import topoUrl from "../../../data/world-land-110m.json?url";
import type { Topology } from "topojson-specification";
import type { FaceCache } from "../faces/faces.js";
import { fireMissile, findHit, stepDefense, zombiePosition } from "./defense.js";
import { isFireKey, moveCursor } from "./keyboard.js";
import { resolveHighContrast, resolveReducedMotion } from "../settings/prefs.js";
import type { Point } from "./projection.js";
import {
  drawCrosshair,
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
  /** Force reduced motion on or off. undefined goes back to the operating system preference. */
  setReducedMotion: (on: boolean | undefined) => void;
  /** Force high contrast on or off. undefined goes back to the operating system preference. */
  setHighContrast: (on: boolean | undefined) => void;
  /** Called with a zombie's event id when the user fires at or selects it (R7.3). */
  setOnSelect: (cb: ((id: string) => void) | undefined) => void;
  stop: () => void;
}

/** Create a board on the canvas. Loads the basemap once, then animates frames on top. */
export async function createBoard(
  canvas: HTMLCanvasElement,
  config: BoardConfig = DEFAULT_CONFIG,
  faces?: FaceCache,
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
  let reducedChoice: boolean | undefined;
  let contrastChoice: boolean | undefined;
  let onSelect: ((id: string) => void) | undefined;
  let cursor: Point = { x: canvas.width / 2, y: canvas.height / 2 };
  let focused = false;
  // OS reduced-motion preference. Read live so a change applies at once. A page choice overrides it.
  const motionQuery =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : undefined;
  const contrastQuery =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-contrast: more)")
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
    const hc = resolveHighContrast(contrastChoice, contrastQuery?.matches ?? false);
    for (const o of state.active)
      drawObject(
        ctx,
        o,
        canvas.width,
        canvas.height,
        resolveReducedMotion(reducedChoice, motionQuery?.matches ?? false),
        faces?.imageFor(o.domain),
        hc,
      );
    drawHouse(ctx, canvas.width, canvas.height);
    drawHorde(ctx, state.horde, canvas.width, canvas.height, state.active.length);
    for (const m of state.missiles) drawMissile(ctx, m);
    if (focused) drawCrosshair(ctx, cursor);
    drawHud(ctx, statusLines(snapshot(status, Date.now()), auto), hc);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  // Click or tap fires a missile at that point. Client-side only; no network call.
  /** Fire at a canvas point, and report the inbound zombie under it, if any. */
  const fireAt = (target: Point): void => {
    fireMissile(state, target, canvas.width, canvas.height);
    const inbound = state.active.filter((o) => o.status === "blocked" && o.state === "inbound");
    const i = findHit(
      target,
      inbound.map((z) => zombiePosition(z, canvas.width, canvas.height)),
    );
    const hit = i >= 0 ? inbound[i] : undefined;
    if (hit) onSelect?.(hit.id);
  };
  const onPointerDown = (e: PointerEvent): void => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const target = {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    };
    cursor = target;
    fireAt(target);
  };
  // Keyboard-only play (R8.2): arrows move the crosshair, Space or Enter fires.
  const onKeyDown = (e: KeyboardEvent): void => {
    const moved = moveCursor(cursor, e.key, canvas.width, canvas.height);
    if (moved) {
      cursor = moved;
      e.preventDefault();
    } else if (isFireKey(e.key)) {
      e.preventDefault();
      fireAt(cursor);
    }
  };
  const onFocus = (): void => {
    focused = true;
  };
  const onBlur = (): void => {
    focused = false;
  };
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("focus", onFocus);
  canvas.addEventListener("blur", onBlur);
  return {
    pushEvent: (ev) => {
      recordEvent(status, Date.now(), ev.status);
      enqueue(state, ev, config);
    },
    setAutoDefense: (on) => {
      auto = on;
    },
    setReducedMotion: (on) => {
      reducedChoice = on;
    },
    setHighContrast: (on) => {
      contrastChoice = on;
    },
    setOnSelect: (cb) => {
      onSelect = cb;
    },
    stop: () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("keydown", onKeyDown);
      canvas.removeEventListener("focus", onFocus);
      canvas.removeEventListener("blur", onBlur);
    },
  };
}

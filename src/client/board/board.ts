/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import topoUrl from "../../../data/world-land-110m.json?url";
import type { Topology } from "topojson-specification";
import type { FaceCache } from "../faces/faces.js";
import { fireMissile, stepDefense, zombiePosition } from "./defense.js";
import { isFireKey } from "./keyboard.js";
import { cursorAfterKey, crosshairSource, lockOn } from "./crosshair.js";
import { resolveHighContrast, resolveReducedMotion } from "../settings/prefs.js";
import type { Point } from "./projection.js";
import {
  drawCrosshair,
  drawHouse,
  drawHud,
  drawMissile,
  drawObject,
  landRings,
  renderBasemap,
} from "./draw.js";
import { frameFlicker, playFrameSounds } from "./boardSound.js";
import {
  createScanlines,
  drawScanlines,
  makeScanlinePattern,
  scanlineLook,
  stepBar,
  triggerFlicker,
} from "./scanlines.js";
import { createState, DEFAULT_CONFIG, enqueue, step } from "./queue.js";
import { boardLines, createStatus, recordEvent, recordScore, snapshot } from "../status/status.js";
import type { StatusSnapshot } from "../status/status.js";
import { clockNow, createStatusClock, eventTime } from "../status/clock.js";
import type { EventTiming } from "../status/clock.js";
import { toCanvasPoint } from "./fit.js";
import type { BoardConfig, BoardEvent, Destruction } from "./types.js";

/**
 * What the board needs from a sound player. It names a sound and nothing else: no domain, event,
 * or zombie object is ever passed (R1.5, R8.7). The audio module fits this shape.
 */
export interface BoardSound {
  play: (name: "intercept" | "explosion") => void;
  /** The module decides whether its auto-detonation option is on (R8.16). */
  playAutoDetonation: () => void;
  /** True while the ambient hum plays: started by the first action and switched on (R8.13, R9.4). */
  isHumPlaying?: () => boolean;
}

export interface Board {
  /**
   * Feed an event to the board. `timing` is the payload's `time` and `speed`; with a speed the
   * status window runs on replay time, without it on the wall clock (R2.8).
   */
  pushEvent: (ev: BoardEvent, timing?: EventTiming) => void;
  /** Turn auto-defense on or off. Default on. Auto-detonation and manual fire work either way. */
  setAutoDefense: (on: boolean) => void;
  /** Force reduced motion on or off. undefined goes back to the operating system preference. */
  setReducedMotion: (on: boolean | undefined) => void;
  /** Force high contrast on or off. undefined goes back to the operating system preference. */
  setHighContrast: (on: boolean | undefined) => void;
  /**
   * Halloween mode on or off (R9.7). Drawing only: candy corn missiles and pumpkin buckets
   * (R5.8, R4.3). Hit detection, score, detonation and statistics do not read it.
   */
  setHalloween: (on: boolean) => void;
  /** Current DEFCON and Pi-hole totals, for the corner HUD. */
  getStatus: () => StatusSnapshot;
  stop: () => void;
}

/** Create a board on the canvas. Loads the basemap once, then animates frames on top. */
export async function createBoard(
  canvas: HTMLCanvasElement,
  config: BoardConfig = DEFAULT_CONFIG,
  faces?: FaceCache,
  sound?: BoardSound,
  /**
   * Called once per frame with the zombies destroyed in that frame (R12.2), each with its launch
   * face and never the domain, and the frame's wall time.
   */
  onFrame?: (destroyed: readonly Destruction[], now: number) => void,
): Promise<Board> {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D not available");
  const res = await fetch(topoUrl);
  const topology = (await res.json()) as Topology;
  const rings = landRings(topology);
  let basemap = renderBasemap(rings, canvas.width, canvas.height);
  const state = createState();
  const status = createStatus();
  const clock = createStatusClock();
  let auto = true;
  let halloween = true;
  let syncedScore = 0;
  let reducedChoice: boolean | undefined;
  let contrastChoice: boolean | undefined;
  let cursor: Point = { x: canvas.width / 2, y: canvas.height / 2 };
  let focused = false;
  let pointerOverMap = false;
  let pointerOverUi = false;
  // OS reduced-motion preference. Read live so a change applies at once. A page choice overrides it.
  const motionQuery =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : undefined;
  const contrastQuery =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-contrast: more)")
      : undefined;
  const scan = createScanlines();
  const scanPattern = makeScanlinePattern(ctx);
  let raf = 0;
  let last = performance.now();

  const frame = (now: number): void => {
    const dt = now - last;
    last = now;
    if (basemap.width !== canvas.width || basemap.height !== canvas.height) {
      basemap = renderBasemap(rings, canvas.width, canvas.height);
    }
    const before = { score: state.score, shot: state.shot, detonated: state.detonated };
    state.destroyed = [];
    step(state, dt, config);
    stepDefense(state, dt, canvas.width, canvas.height, auto);
    // This frame's destroyed zombies, beside the counter comparisons below (R12.2).
    onFrame?.(state.destroyed, now);
    // User hits play the Explosion. Auto-defense hits and auto-detonations go through the
    // module's auto-detonation call (R8.15, R8.16).
    if (sound) playFrameSounds(sound, before, state);
    // The scanline flicker follows the same events, with or without sound (R9.5).
    const flicker = frameFlicker(before, state);
    if (flicker) triggerFlicker(scan, now, flicker);
    stepBar(scan, dt, sound?.isHumPlaying?.() ?? false);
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
        faces?.imageFor(o.faceIndex),
        hc,
        halloween,
      );
    drawHouse(ctx, canvas.width, canvas.height);
    for (const m of state.missiles) drawMissile(ctx, m, halloween);
    const reduced = resolveReducedMotion(reducedChoice, motionQuery?.matches ?? false);
    // Scanlines over the map layer, below the crosshair and HUD (R9.3, R9.6).
    drawScanlines(ctx, canvas.width, canvas.height, scanlineLook(scan, now, reduced), scanPattern);
    const source = crosshairSource({ pointerOverMap, pointerOverUi, canvasFocused: focused });
    if (source !== "none") {
      const locked = lockOn(
        cursor,
        state.active
          .filter((o) => o.status === "blocked" && o.state === "inbound")
          .map((z) => zombiePosition(z, canvas.width, canvas.height)),
      );
      drawCrosshair(ctx, cursor, locked, reduced, now);
    }
    // The map is cropped to cover the viewport, so the visible corner can be inside the canvas.
    // Start below the DOM HUD button.
    const box = canvas.getBoundingClientRect();
    const vis =
      box.width > 0 && box.height > 0
        ? toCanvasPoint(0, 0, box, canvas.width, canvas.height)
        : { x: 0, y: 0 };
    drawHud(ctx, boardLines(snapshot(status, clockNow(clock)), auto), hc, {
      x: Math.max(0, vis.x),
      y: Math.max(0, vis.y) + 32,
    });
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  // Click or tap fires a missile at that point. Client-side only; no network call.
  /** Fire at a canvas point. A shot only fires; it does not select or open anything (R7.3). */
  const fireAt = (target: Point): void => {
    if (fireMissile(state, target, canvas.width, canvas.height)) sound?.play("intercept");
  };
  const pointToCanvas = (e: PointerEvent): Point | undefined => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return undefined;
    return toCanvasPoint(e.clientX, e.clientY, rect, canvas.width, canvas.height);
  };
  const onPointerDown = (e: PointerEvent): void => {
    const target = pointToCanvas(e);
    if (!target) return;
    cursor = target;
    fireAt(target);
  };
  const onPointerMove = (e: PointerEvent): void => {
    const p = pointToCanvas(e);
    if (p) cursor = p;
  };
  // Which element the pointer is over decides who owns the crosshair. The HUD, drawer and
  // controls sit above the canvas, so entering one of them means "over UI" (R5.6).
  const onPointerOver = (e: PointerEvent): void => {
    pointerOverMap = e.target === canvas;
    pointerOverUi = !pointerOverMap && e.target instanceof Element && e.target !== document.body;
  };
  const onPointerOut = (e: PointerEvent): void => {
    if (e.relatedTarget === null) {
      pointerOverMap = false;
      pointerOverUi = false;
    }
  };
  // Keyboard-only play (R8.2): arrows move the crosshair, Space or Enter fires.
  const onKeyDown = (e: KeyboardEvent): void => {
    const moved = cursorAfterKey(
      { pointerOverMap, pointerOverUi, canvasFocused: focused },
      cursor,
      e.key,
      canvas.width,
      canvas.height,
    );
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
  canvas.addEventListener("pointermove", onPointerMove);
  document.addEventListener("pointerover", onPointerOver);
  document.addEventListener("pointerout", onPointerOut);
  canvas.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("focus", onFocus);
  canvas.addEventListener("blur", onBlur);
  return {
    pushEvent: (ev, timing = {}) => {
      recordEvent(status, eventTime(clock, timing), ev.status);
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
    setHalloween: (on) => {
      halloween = on;
    },
    getStatus: () => snapshot(status, clockNow(clock)),
    stop: () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerover", onPointerOver);
      document.removeEventListener("pointerout", onPointerOut);
      canvas.removeEventListener("keydown", onKeyDown);
      canvas.removeEventListener("focus", onFocus);
      canvas.removeEventListener("blur", onBlur);
    },
  };
}

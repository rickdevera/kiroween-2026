/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { createAudio } from "./audio/audio.js";
import { clampVolume } from "./settings/prefs.js";
import { createBoard } from "./board/board.js";
import { modeLabel, parseStreamMessage, streamUrl } from "./board/stream.js";
import type { BoardEvent } from "./board/types.js";
import { createBrowserFaceCache } from "./faces/faceAssets.js";
import { createInsights, recordInsight } from "./insights/insights.js";
import { createInsightPanel } from "./insights/panel.js";
import { coverFit } from "./board/fit.js";
import { drawerMotion, isDrawerToggleKey, nextDrawer } from "./insights/drawer.js";
import type { DrawerAction, DrawerState } from "./insights/drawer.js";
import { hudLabel, hudText } from "./status/hud.js";

const canvas = document.getElementById("board");
const panelRoot = document.getElementById("insights");
if (canvas instanceof HTMLCanvasElement && panelRoot) {
  // Full-screen map (R4.1): a 2:1 box that covers the viewport, centered. Shapes stay true and
  // pointer mapping stays one scale. The backing store matches the box, so the basemap is
  // redrawn once per size change by the board loop.
  const fitCanvas = (): void => {
    const fit = coverFit(window.innerWidth, window.innerHeight);
    canvas.style.width = fit.width + "px";
    canvas.style.height = fit.height + "px";
    canvas.style.left = fit.left + "px";
    canvas.style.top = fit.top + "px";
    const w = Math.max(640, Math.round(fit.width));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== w / 2) canvas.height = w / 2;
  };
  fitCanvas();
  window.addEventListener("resize", fitCanvas);
  const store = createInsights();
  const panel = createInsightPanel(panelRoot, store);
  setInterval(panel.refresh, 1000);
  const drawer = document.getElementById("drawer");
  const hud = document.getElementById("hud");
  const closeBtn = document.getElementById("drawer-close");
  let drawerState: DrawerState = { open: false };
  let returnFocus: HTMLElement | undefined;
  const applyDrawer = (action: DrawerAction): void => {
    if (!drawer) return;
    const next = nextDrawer(drawerState, action);
    if (next.open === drawerState.open) return;
    drawerState = next;
    drawer.classList.toggle("open", next.open);
    hud?.setAttribute("aria-expanded", String(next.open));
    if (next.open) {
      const active = document.activeElement;
      returnFocus = active instanceof HTMLElement && active !== document.body ? active : undefined;
      drawer.focus();
    } else {
      (returnFocus && returnFocus.isConnected ? returnFocus : canvas).focus();
      returnFocus = undefined;
    }
  };
  hud?.addEventListener("click", () => applyDrawer("hud"));
  closeBtn?.addEventListener("click", () => applyDrawer("close"));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (drawerState.open) {
        e.preventDefault();
        applyDrawer("escape");
      }
    } else if (isDrawerToggleKey(e.key, { ctrl: e.ctrlKey, meta: e.metaKey, alt: e.altKey })) {
      e.preventDefault();
      applyDrawer("toggle");
    }
  });
  // Sound (R8.8): the audio context is made on the first click, tap, or key press, not before.
  const audio = createAudio();
  const firstAction = ["pointerdown", "pointerup", "click", "keydown"] as const;
  const onFirstAction = (): void => {
    audio.start();
    if (audio.isRunning())
      for (const t of firstAction) window.removeEventListener(t, onFirstAction, true);
  };
  for (const t of firstAction) window.addEventListener(t, onFirstAction, true);
  const muteBtn = document.getElementById("mute");
  if (muteBtn) {
    const paintMute = (): void => {
      const muted = audio.getSettings().muted;
      muteBtn.textContent = muted ? "Sound: off" : "Sound: on";
      muteBtn.setAttribute("aria-pressed", String(muted));
    };
    muteBtn.addEventListener("click", () => {
      audio.setMuted(!audio.getSettings().muted);
      paintMute();
    });
    paintMute();
  }
  const volume = document.getElementById("volume");
  if (volume instanceof HTMLInputElement) {
    volume.value = String(Math.round(audio.getSettings().volume * 100));
    volume.addEventListener("input", () =>
      audio.setVolume(clampVolume(Number(volume.value) / 100, audio.getSettings().volume)),
    );
  }
  const hum = document.getElementById("hum");
  if (hum instanceof HTMLInputElement) {
    hum.checked = audio.getSettings().hum;
    hum.addEventListener("change", () => audio.setHum(hum.checked));
  }
  const autoSound = document.getElementById("auto-detonation-sound");
  if (autoSound instanceof HTMLInputElement) {
    autoSound.checked = audio.getSettings().autoDetonationSound;
    autoSound.addEventListener("change", () => audio.setAutoDetonationSound(autoSound.checked));
  }
  createBrowserFaceCache()
    .then((faces) => createBoard(canvas, undefined, faces, audio))
    .then((board) => {
      if (hud) {
        const paint = (): void => {
          const snap = board.getStatus();
          hud.textContent = hudText(snap);
          hud.setAttribute("aria-label", hudLabel(snap));
        };
        paint();
        setInterval(paint, 500);
      }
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
        // The calm class turns off the drawer slide; drawerMotion decides (R8.5).
        const applyMotion = (): void => {
          document.body.classList.toggle("calm", drawerMotion(motion.checked) === "none");
        };
        motion.addEventListener("change", () => {
          board.setReducedMotion(motion.checked);
          applyMotion();
        });
        applyMotion();
      }
      // Backend event stream. The label shows the source of the latest event: DEMO MODE or
      // REPLAY. Live shows none.
      const label = document.getElementById("mode-label");
      const source = new EventSource(streamUrl(window.location));
      source.onmessage = (msg: MessageEvent<string>): void => {
        const parsed = parseStreamMessage(msg.data);
        if (!parsed) return;
        if (label) {
          const text = modeLabel(parsed.mode);
          label.textContent = text ?? "";
          label.hidden = text === null;
        }
        feed(parsed.event);
      };
    })
    .catch((err: unknown) => console.error("board failed to start", err));
}

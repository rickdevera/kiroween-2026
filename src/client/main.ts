/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { createAudio } from "./audio/audio.js";
import { clampVolume, resolveAutoDefense, resolveReducedMotion } from "./settings/prefs.js";
import { createBoard } from "./board/board.js";
import { modeLabel, parseStreamMessage, streamUrl } from "./board/stream.js";
import type { BoardEvent } from "./board/types.js";
import type { EventTiming } from "./status/clock.js";
import { createBrowserFaceCache } from "./faces/faceAssets.js";
import { createInsights, recordInsight } from "./insights/insights.js";
import { createInsightPanel } from "./insights/panel.js";
import { coverFit } from "./board/fit.js";
import { drawerMotion, isDrawerToggleKey } from "./insights/drawer.js";
import {
  dialogKeyRoute,
  isSettingsKey,
  nextPanels,
  popoverKeyRoute,
  trapTab,
} from "./settings/dialog.js";
import type { PanelAction, Panels } from "./settings/dialog.js";
import { attractInput, attractTick, createAttract } from "./settings/attract.js";
import type { AttractCommand } from "./settings/attract.js";
import { outsidePointerAction, popoverMaxWidth, titleMaxWidth, titleTop } from "./settings/info.js";
import type { Box, PointerPlace } from "./settings/info.js";
import { browserStorage, loadSettings, saveSetting } from "./settings/storage.js";
import type { SettingName, StoredSettings } from "./settings/storage.js";
import { hudLabel, hudText } from "./status/hud.js";
import { createAlertDisplay, updateAlert } from "./status/alert.js";
import { createFlashBudget } from "./status/flashBudget.js";
import {
  createReplayClock,
  receive as receiveClock,
  tick as tickClock,
} from "./status/replayClock.js";
import { halloweenFromUrl, isHalloweenKey, resolveHalloween } from "./settings/halloween.js";
import { createFallenPanel } from "./fallen/panel.js";
import type { FallenPanel } from "./fallen/panel.js";
import { createLegend } from "./fallen/legend.js";
import { fallenTop, unionBox } from "./fallen/layout.js";
import type { Board } from "./board/board.js";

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
  // Settings the user changed earlier (R8.25). Unavailable storage gives {} and the defaults.
  const storage = browserStorage();
  let stored: StoredSettings = loadSettings(storage);
  const remember = <K extends SettingName>(
    name: K,
    value: NonNullable<StoredSettings[K]>,
  ): void => {
    stored = saveSetting(storage, stored, name, value);
  };
  // Sound (R8.8): the audio context is made on the first click, tap, or key press, not before.
  const audio = createAudio();
  const firstAction = ["pointerdown", "pointerup", "click", "keydown"] as const;
  const onFirstAction = (): void => {
    audio.start();
    if (audio.isRunning())
      for (const t of firstAction) window.removeEventListener(t, onFirstAction, true);
  };
  for (const t of firstAction) window.addEventListener(t, onFirstAction, true);
  // One flash budget for the whole screen: the HUD pulse and the Whacked! panel's cells (R12.4).
  const flashes = createFlashBudget();
  // Halloween mode (R9.7): the URL parameter, else a stored choice, else on. Stored only when the
  // user changes it, by the `h` key or the dialog control (R8.25).
  let halloween = resolveHalloween(halloweenFromUrl(window.location.search), stored.halloween);
  let liveBoard: Board | undefined;
  let fallen: FallenPanel | undefined;
  // Halloween legend, lower left: shown only with the flag on, static, no counters.
  const legendRoot = document.getElementById("legend");
  const legend = legendRoot ? createLegend(legendRoot) : undefined;
  legend?.setEnabled(halloween);
  const halloweenBox = document.getElementById("halloween");
  const applyHalloween = (on: boolean, changedByUser: boolean): void => {
    halloween = on;
    liveBoard?.setHalloween(on);
    fallen?.setEnabled(on);
    legend?.setEnabled(on);
    // Place the panel at once, so it never shows where it would overlap (R12.6).
    layoutCenter();
    if (halloweenBox instanceof HTMLInputElement) halloweenBox.checked = on;
    if (changedByUser) remember("halloween", on);
  };
  if (halloweenBox instanceof HTMLInputElement) {
    halloweenBox.checked = halloween;
    halloweenBox.addEventListener("change", () => applyHalloween(halloweenBox.checked, true));
  }
  // Reduced motion for the HUD pulse: the user's page choice, else the OS preference (R6.7).
  let motionChoice: boolean | undefined = stored.reducedMotion;
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reducedNow = (): boolean => resolveReducedMotion(motionChoice, motionQuery.matches);
  const drawer = document.getElementById("drawer");
  const hud = document.getElementById("hud");
  const closeBtn = document.getElementById("drawer-close");
  const settings = document.getElementById("settings");
  const dialog = settings instanceof HTMLDialogElement ? settings : undefined;
  const gear = document.getElementById("settings-open");
  const settingsClose = document.getElementById("settings-close");
  const infoBtn = document.getElementById("info-open");
  const popover = document.getElementById("info-popover");
  // At most one of the settings dialog, the insight drawer and the instructions popover is open
  // (R8.21).
  let panels: Panels = { dialog: false, drawer: false, info: false };
  let returnFocus: HTMLElement | undefined;
  const dialogControls = (): HTMLElement[] =>
    dialog
      ? Array.from(dialog.querySelectorAll<HTMLElement>("button, input")).filter(
          (el) => !(el as HTMLInputElement).disabled,
        )
      : [];
  const showDrawer = (open: boolean): void => {
    if (!drawer) return;
    drawer.classList.toggle("open", open);
    hud?.setAttribute("aria-expanded", String(open));
    if (open) {
      const active = document.activeElement;
      returnFocus = active instanceof HTMLElement && active !== document.body ? active : undefined;
      drawer.focus();
    } else {
      (returnFocus && returnFocus.isConnected ? returnFocus : canvas).focus();
      returnFocus = undefined;
    }
  };
  // The dialog is modal: the rest of the page is inert, so the board canvas cannot take focus or
  // keys while it is open (R8.19, R8.20). The board loop keeps running behind it (R8.22).
  const showDialog = (open: boolean): void => {
    if (!dialog) return;
    gear?.setAttribute("aria-expanded", String(open));
    if (open) {
      if (!dialog.open) dialog.showModal();
      dialogControls()
        .find((el) => el instanceof HTMLInputElement)
        ?.focus();
    } else {
      if (dialog.open) dialog.close();
      gear?.focus();
    }
  };
  // The instructions popover (R8.26): a small panel, not a modal, so no focus trap. Showing or
  // hiding it never moves focus; the callers that must (Esc, the (i) button) do so themselves.
  // No transition, so reduced motion needs nothing extra (R8.30).
  const showInfo = (open: boolean): void => {
    if (popover) popover.hidden = !open;
    infoBtn?.setAttribute("aria-expanded", String(open));
  };
  const applyPanels = (action: PanelAction): void => {
    const next = nextPanels(panels, action);
    const prev = panels;
    panels = next;
    if (prev.info && !next.info) showInfo(false);
    if (prev.dialog && !next.dialog) showDialog(false);
    if (prev.drawer !== next.drawer) showDrawer(next.drawer);
    if (!prev.dialog && next.dialog) showDialog(true);
    if (!prev.info && next.info) showInfo(true);
  };
  const placeOf = (target: EventTarget | null): PointerPlace => {
    if (!(target instanceof Node)) return "elsewhere";
    if (popover?.contains(target)) return "popover";
    if (infoBtn?.contains(target)) return "info-button";
    return "elsewhere";
  };
  // The (i) button (R8.26, R8.27): pointer, Enter or Space toggle the popover, and focus stays on
  // (or returns to) the button. A real click or key press here is a first action for audio (R8.8).
  infoBtn?.addEventListener("keydown", () => audio.start());
  infoBtn?.addEventListener("click", () => {
    audio.start();
    applyPanels("toggle-info");
    infoBtn.focus();
  });
  // Outside click (R8.27): closes the popover without moving focus. The event is not stopped,
  // so a click on the map still fires (R5.1).
  document.addEventListener("pointerdown", (e) => {
    const action = outsidePointerAction(panels.info, placeOf(e.target));
    if (action) applyPanels(action);
  });
  // Attract mode (R8.31-R8.33), on the wall clock. It opens and closes the popover only through
  // the `info` panel actions, so it never moves focus and never touches audio. Only a click, tap
  // or key press is input; pointer movement is not listened to at all.
  let attract = createAttract(performance.now());
  const runAttract = (command: AttractCommand): void => {
    if (command) applyPanels(command);
  };
  const onAttractInput = (e: Event): void => {
    const step = attractInput(
      attract,
      e.type,
      performance.now(),
      placeOf(e.target) !== "elsewhere",
      panels.info,
    );
    attract = step.state;
    runAttract(step.command);
  };
  document.addEventListener("pointerdown", onAttractInput, true);
  document.addEventListener("keydown", onAttractInput, true);
  const tickAttract = (): void => {
    const step = attractTick(
      attract,
      performance.now(),
      panels.drawer || panels.dialog,
      panels.info,
    );
    attract = step.state;
    runAttract(step.command);
  };
  // Layout (R8.29, R12.6): the top-center column drops below the HUD and top-right buttons when
  // it would touch them; the Whacked! panel is vertically centered at the left edge between the
  // HUD and the legend, clear of the title and top-right buttons, and hidden when that space is
  // too short; the popover stays clear of the panel and the legend.
  const topCenter = document.getElementById("top-center");
  const topbar = document.getElementById("topbar");
  const fallenRoot = document.getElementById("fallen");
  const boxOf = (el: HTMLElement | null): Box | null => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0
      ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
      : null;
  };
  const layoutCenter = (): void => {
    const vw = document.documentElement.clientWidth;
    if (topCenter) {
      topCenter.style.setProperty("--title-max", titleMaxWidth(vw) + "px");
      const width = topCenter.getBoundingClientRect().width;
      topCenter.style.setProperty(
        "--title-top",
        titleTop(vw, width, boxOf(hud), boxOf(topbar)) + "px",
      );
    }
    let panelBox: Box | null = null;
    if (fallenRoot && !fallenRoot.hidden) {
      // Measured with visibility hidden when there was no room before, so the size is known.
      const size = fallenRoot.getBoundingClientRect();
      const top =
        size.width > 0 && size.height > 0
          ? fallenTop(
              document.documentElement.clientHeight,
              { width: size.width, height: size.height },
              boxOf(hud),
              boxOf(legendRoot),
              [boxOf(topCenter), boxOf(topbar)],
            )
          : null;
      fallenRoot.classList.toggle("no-room", top === null);
      if (top !== null) {
        fallenRoot.style.setProperty("--fallen-top", top + "px");
        panelBox = boxOf(fallenRoot);
      }
    }
    popover?.style.setProperty(
      "--popover-max",
      popoverMaxWidth(vw, unionBox(panelBox, boxOf(legendRoot))) + "px",
    );
  };
  layoutCenter();
  window.addEventListener("resize", layoutCenter);
  setInterval(layoutCenter, 250);
  tickAttract();
  setInterval(tickAttract, 250);
  hud?.addEventListener("click", () => applyPanels("open-drawer"));
  closeBtn?.addEventListener("click", () => applyPanels("close-drawer"));
  // A click or key press on the gear is a first action for audio (R8.24).
  gear?.addEventListener("keydown", () => audio.start());
  gear?.addEventListener("click", () => {
    audio.start();
    applyPanels("toggle-dialog");
  });
  settingsClose?.addEventListener("click", () => applyPanels("close-dialog"));
  // The browser's own Esc handling and any other close path end in the same state.
  dialog?.addEventListener("cancel", (e) => {
    e.preventDefault();
    applyPanels("close-dialog");
  });
  dialog?.addEventListener("close", () => {
    if (panels.dialog) applyPanels("close-dialog");
  });
  document.addEventListener("keydown", (e) => {
    const mods = { ctrl: e.ctrlKey, meta: e.metaKey, alt: e.altKey };
    if (panels.dialog) {
      if (e.key === "Tab") {
        // Focus trap (R8.19).
        const items = dialogControls();
        const active = document.activeElement;
        const at = active instanceof HTMLElement ? items.indexOf(active) : -1;
        const next = items[trapTab(at, items.length, e.shiftKey)];
        if (next) {
          e.preventDefault();
          next.focus();
        }
        return;
      }
      const route = dialogKeyRoute(e.key, mods);
      if (route === "close") {
        e.preventDefault();
        applyPanels("close-dialog");
      } else if (route === "ignore") {
        e.preventDefault();
      }
      // "control": the focused dialog control handles it. Nothing on the board acts (R8.20).
      return;
    }
    if (panels.info) {
      // Popover open (R8.21, R8.27, R8.28). Arrows, Space and Enter stay with the focused
      // element: board keys listen on the canvas only, so on the popover or the (i) button they
      // neither move the crosshair nor fire.
      const route = popoverKeyRoute(e.key, mods);
      if (route === "stay") return;
      e.preventDefault();
      if (route === "close") {
        applyPanels("close-info");
        infoBtn?.focus();
      } else if (route === "drawer") applyPanels("open-drawer");
      else if (route === "dialog") applyPanels("open-dialog");
      else applyHalloween(!halloween, true);
      return;
    }
    if (e.key === "Escape") {
      if (panels.drawer) {
        e.preventDefault();
        applyPanels("close-drawer");
      }
    } else if (isDrawerToggleKey(e.key, mods)) {
      e.preventDefault();
      applyPanels("toggle-drawer");
    } else if (isSettingsKey(e.key, mods)) {
      e.preventDefault();
      applyPanels("open-dialog");
    } else if (isHalloweenKey(e.key, mods)) {
      // Not reached while the dialog has focus: that branch returned above (R8.21).
      e.preventDefault();
      applyHalloween(!halloween, true);
    }
  });
  const muteBtn = document.getElementById("mute");
  // Stored sound settings apply before the controls paint. Nothing stored keeps the defaults.
  if (stored.muted !== undefined) audio.setMuted(stored.muted);
  if (stored.volume !== undefined) audio.setVolume(stored.volume);
  if (stored.hum !== undefined) audio.setHum(stored.hum);
  if (stored.autoDetonationSound !== undefined)
    audio.setAutoDetonationSound(stored.autoDetonationSound);
  if (muteBtn) {
    const paintMute = (): void => {
      const muted = audio.getSettings().muted;
      muteBtn.textContent = muted ? "Sound: off" : "Sound: on";
      muteBtn.setAttribute("aria-pressed", String(muted));
    };
    muteBtn.addEventListener("click", () => {
      audio.setMuted(!audio.getSettings().muted);
      remember("muted", audio.getSettings().muted);
      paintMute();
    });
    paintMute();
  }
  const volume = document.getElementById("volume");
  if (volume instanceof HTMLInputElement) {
    volume.value = String(Math.round(audio.getSettings().volume * 100));
    volume.addEventListener("input", () => {
      audio.setVolume(clampVolume(Number(volume.value) / 100, audio.getSettings().volume));
      remember("volume", audio.getSettings().volume);
    });
  }
  const hum = document.getElementById("hum");
  if (hum instanceof HTMLInputElement) {
    hum.checked = audio.getSettings().hum;
    hum.addEventListener("change", () => {
      audio.setHum(hum.checked);
      remember("hum", hum.checked);
    });
  }
  const autoSound = document.getElementById("auto-detonation-sound");
  if (autoSound instanceof HTMLInputElement) {
    autoSound.checked = audio.getSettings().autoDetonationSound;
    autoSound.addEventListener("change", () => {
      audio.setAutoDetonationSound(autoSound.checked);
      remember("autoDetonationSound", autoSound.checked);
    });
  }
  createBrowserFaceCache()
    .then((faces) => {
      // The Whacked! panel (R12): fed the board's per-frame destroyed list, painted on the board's
      // frames, which run on the wall clock (R12.2).
      const panelNow = fallenRoot ? createFallenPanel(fallenRoot, faces, flashes) : undefined;
      fallen = panelNow;
      panelNow?.setEnabled(halloween);
      layoutCenter();
      return createBoard(canvas, undefined, faces, audio, (destroyed, now) => {
        panelNow?.record(destroyed, now);
        panelNow?.frame(now, reducedNow());
      });
    })
    .then((board) => {
      liveBoard = board;
      board.setHalloween(halloween);
      if (hud) {
        // Threat Level (R6.5-R6.7): the label and border cue follow the computed level; the pulse
        // waits for the display-only hold on the wall clock. One polite announcement per level
        // change. No sound (R8.15).
        const alert = createAlertDisplay();
        const alertStatus = document.getElementById("alert-status");
        const paint = (): void => {
          const snap = board.getStatus();
          const view = updateAlert(
            alert,
            snap.threatLevel,
            performance.now(),
            reducedNow(),
            flashes,
          );
          hud.textContent = hudText(snap);
          hud.setAttribute("aria-label", hudLabel(snap));
          hud.classList.toggle("cue-elevated", view.cue === "elevated");
          hud.classList.toggle("cue-critical", view.cue === "critical");
          if (view.pulseRate > 0) hud.style.setProperty("--pulse-period", 1 / view.pulseRate + "s");
          hud.classList.toggle("pulsing", view.pulseRate > 0);
          if (view.announce && alertStatus) alertStatus.textContent = view.announce;
        };
        paint();
        setInterval(paint, 500);
      }
      const feed = (ev: BoardEvent, timing: EventTiming): void => {
        recordInsight(store, ev);
        board.pushEvent(ev, timing);
      };
      const toggle = document.getElementById("auto-defense");
      if (toggle instanceof HTMLInputElement) {
        toggle.checked = resolveAutoDefense(stored.autoDefense);
        board.setAutoDefense(toggle.checked);
        toggle.addEventListener("change", () => {
          board.setAutoDefense(toggle.checked);
          remember("autoDefense", toggle.checked);
        });
      }
      const contrast = document.getElementById("high-contrast");
      if (contrast instanceof HTMLInputElement) {
        // Starts from a stored choice, else the OS preference. Once the user touches the box,
        // their choice wins and is remembered (R8.25).
        contrast.checked =
          stored.highContrast ?? window.matchMedia("(prefers-contrast: more)").matches;
        const applyContrast = (): void => {
          board.setHighContrast(contrast.checked);
          document.body.classList.toggle("hc", contrast.checked);
        };
        contrast.addEventListener("change", () => {
          applyContrast();
          remember("highContrast", contrast.checked);
        });
        if (contrast.checked || stored.highContrast !== undefined) applyContrast();
      }
      const motion = document.getElementById("reduced-motion");
      if (motion instanceof HTMLInputElement) {
        // Starts from a stored choice, else the OS preference. Once the user touches the box,
        // their choice wins and is remembered (R8.25).
        motion.checked =
          stored.reducedMotion ?? window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (stored.reducedMotion !== undefined) board.setReducedMotion(stored.reducedMotion);
        // The calm class turns off the drawer slide and the dialog fade; drawerMotion decides
        // (R8.5, R8.23).
        const applyMotion = (): void => {
          document.body.classList.toggle("calm", drawerMotion(motion.checked) === "none");
        };
        motion.addEventListener("change", () => {
          motionChoice = motion.checked;
          board.setReducedMotion(motion.checked);
          remember("reducedMotion", motion.checked);
          applyMotion();
        });
        applyMotion();
      }
      // Backend event stream. The label shows REPLAY when the latest event is a replay, with the
      // speed when above 1 (R2.2, R2.7). Live shows none.
      const label = document.getElementById("mode-label");
      // Replay clock line below the label: the capture's real local date and time of the latest
      // event, at most one change per second; hidden without a replay speed (R2.7, R2.12).
      const clockLine = document.getElementById("replay-clock");
      const replayClock = createReplayClock();
      const paintClock = (): void => {
        if (!clockLine || !tickClock(replayClock, Date.now())) return;
        clockLine.textContent = replayClock.shown ?? "";
        clockLine.hidden = replayClock.shown === null;
      };
      setInterval(paintClock, 250);
      const source = new EventSource(streamUrl(window.location));
      source.onmessage = (msg: MessageEvent<string>): void => {
        const parsed = parseStreamMessage(msg.data);
        if (!parsed) return;
        if (label) {
          const text = modeLabel(parsed.mode, parsed.speed);
          label.textContent = text ?? "";
          label.hidden = text === null;
        }
        receiveClock(replayClock, parsed);
        paintClock();
        const timing: EventTiming = {};
        if (parsed.time !== undefined) timing.time = parsed.time;
        if (parsed.speed !== undefined) timing.speed = parsed.speed;
        feed(parsed.event, timing);
      };
    })
    .catch((err: unknown) => console.error("board failed to start", err));
}

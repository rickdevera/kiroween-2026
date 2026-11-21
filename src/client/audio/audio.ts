/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { clampVolume } from "../settings/prefs.js";
import { createEffectTracker } from "./effectCap.js";
import { createHum, makeNoiseBuffer, PLAYERS, SOUND_DURATION_S } from "./sounds.js";
import type { Kit, SoundName } from "./sounds.js";

export type { SoundName } from "./sounds.js";

/** What the user can set. The module takes nothing else but a sound name. */
export interface AudioSettings {
  muted: boolean;
  /** 0 to 1. */
  volume: number;
  /** Ambient hum on or off. */
  hum: boolean;
  /** Play the Explosion when a zombie auto-detonates (R8.16). */
  autoDetonationSound: boolean;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  muted: false,
  volume: 0.8,
  hum: true,
  autoDetonationSound: true,
};

/** Ambient hum level: the earlier 0.504 raised by 2 dB of amplitude, about 0.6345 (R8.13). */
export const HUM_LEVEL = 0.504 * 10 ** (2 / 20);
export interface AudioModule {
  /**
   * Call from a user's first click, tap, or key press (R8.8). The first call creates the audio
   * context. Later calls resume it if the browser suspended it. Before the first call the module is silent.
   */
  start: () => void;
  /** True once the context exists and is running. */
  isRunning: () => boolean;
  /** Play one sound by name. Does nothing before start, while muted, or at the overlap cap. */
  play: (name: SoundName) => void;
  /** Play the Explosion for an auto-detonation, only when that option is on (R8.16). */
  playAutoDetonation: () => void;
  setMuted: (muted: boolean) => void;
  setVolume: (volume: number) => void;
  setHum: (on: boolean) => void;
  setAutoDetonationSound: (on: boolean) => void;
  getSettings: () => AudioSettings;
  /** True once the hum has started (first action) and while its toggle is on. Mute does not change it. */
  isHumPlaying: () => boolean;
}

function browserContext(): AudioContext | undefined {
  return typeof AudioContext === "function" ? new AudioContext() : undefined;
}

/** Create the module. `createContext` is injectable for tests. */
export function createAudio(
  createContext: () => AudioContext | undefined = browserContext,
): AudioModule {
  const settings: AudioSettings = { ...DEFAULT_AUDIO_SETTINGS };
  const tracker = createEffectTracker();
  let ctx: AudioContext | undefined;
  let kit: Kit | undefined;
  let master: GainNode | undefined;
  let hum: GainNode | undefined;

  const applyLevels = (): void => {
    if (!ctx || !master || !hum) return;
    const now = ctx.currentTime;
    master.gain.setTargetAtTime(settings.muted ? 0 : settings.volume, now, 0.02);
    hum.gain.setTargetAtTime(settings.hum ? HUM_LEVEL : 0, now, 0.3);
  };

  const start = (): void => {
    if (!ctx) {
      const made = createContext();
      if (!made) return;
      ctx = made;
      master = ctx.createGain();
      master.gain.value = settings.muted ? 0 : settings.volume;
      const limiter = ctx.createDynamicsCompressor();
      master.connect(limiter).connect(ctx.destination);
      kit = { ctx, out: master, noise: makeNoiseBuffer(ctx) };
      hum = createHum(kit);
      applyLevels();
    }
    if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
  };

  const play = (name: SoundName): void => {
    if (!ctx || !kit || settings.muted || settings.volume <= 0) return;
    if (!tracker.tryStart(ctx.currentTime, SOUND_DURATION_S[name])) return;
    PLAYERS[name](kit, ctx.currentTime);
  };

  return {
    start,
    isRunning: () => ctx?.state === "running",
    play,
    playAutoDetonation: () => {
      if (settings.autoDetonationSound) play("explosion");
    },
    setMuted: (muted) => {
      settings.muted = muted;
      applyLevels();
    },
    setVolume: (volume) => {
      settings.volume = clampVolume(volume, settings.volume);
      applyLevels();
    },
    setHum: (on) => {
      settings.hum = on;
      applyLevels();
    },
    setAutoDetonationSound: (on) => {
      settings.autoDetonationSound = on;
    },
    getSettings: () => ({ ...settings }),
    isHumPlaying: () => hum !== undefined && settings.hum,
  };
}

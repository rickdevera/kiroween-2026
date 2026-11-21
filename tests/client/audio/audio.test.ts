/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect, vi } from "vitest";
import { createAudio, DEFAULT_AUDIO_SETTINGS } from "../../../src/client/audio/audio.js";
import type { SoundName } from "../../../src/client/audio/audio.js";
import { SOUND_DURATION_S, HUM_NOTES_HZ } from "../../../src/client/audio/sounds.js";

/** Any property is a chainable stub, so synthesis can run without a browser. Records calls. */
function fakeContext(): { ctx: AudioContext; created: string[]; hz: number[]; detune: number[] } {
  const created: string[] = [];
  const hz: number[] = [];
  const detune: number[] = [];
  const state = { time: 0 };
  const param = (name: string): unknown =>
    new Proxy(function () {}, {
      get: (_t, p) => (p === "value" ? 0 : node(String(p))),
      set: (_t, p, v) => {
        if (name === "frequency" && p === "value") hz.push(Number(v));
        if (name === "detune" && p === "value") detune.push(Number(v));
        return true;
      },
      apply: () => node(name),
    });
  const node = (name: string): unknown =>
    new Proxy(function () {}, {
      get: (_t, p) => (p === "frequency" || p === "detune" ? param(String(p)) : node(String(p))),
      set: () => true,
      apply: () => node(name),
    });
  const ctx = new Proxy(
    {},
    {
      get: (_t, p) => {
        if (p === "currentTime") return state.time;
        if (p === "sampleRate") return 100;
        if (p === "state") return "running";
        if (p === "resume") return () => Promise.resolve();
        return (...args: unknown[]) => {
          created.push(String(p));
          if (p === "createOscillator") {
            const o = node("osc") as Record<string, unknown>;
            return o;
          }
          void args;
          return node(String(p));
        };
      },
    },
  ) as unknown as AudioContext;
  return { ctx, created, hz, detune };
}

describe("audio module (R8.4, R8.8, R8.16)", () => {
  it("is silent and creates no context before the first action", () => {
    const factory = vi.fn(() => undefined);
    const a = createAudio(factory);
    a.play("intercept");
    a.playAutoDetonation();
    expect(factory).not.toHaveBeenCalled();
    expect(a.isRunning()).toBe(false);
  });
  it("creates the context once, on start", () => {
    const { ctx } = fakeContext();
    const factory = vi.fn(() => ctx);
    const a = createAudio(factory);
    a.start();
    a.start();
    expect(factory).toHaveBeenCalledTimes(1);
    expect(a.isRunning()).toBe(true);
  });
  it("defaults: unmuted, hum on, auto-detonation sound on", () => {
    expect(DEFAULT_AUDIO_SETTINGS).toMatchObject({
      muted: false,
      hum: true,
      autoDetonationSound: true,
    });
    expect(createAudio(() => undefined).getSettings()).toEqual(DEFAULT_AUDIO_SETTINGS);
  });
  it("builds every sound by name without throwing", () => {
    const names: SoundName[] = ["launch", "explosion", "intercept", "interceptExplosion"];
    for (const name of names) {
      const { ctx, created } = fakeContext();
      const a = createAudio(() => ctx);
      a.start();
      const before = created.length;
      a.play(name);
      expect(created.length).toBeGreaterThan(before);
      expect(SOUND_DURATION_S[name]).toBeGreaterThan(2);
    }
  });
  it("makes no sound while muted or at volume 0", () => {
    const { ctx, created } = fakeContext();
    const a = createAudio(() => ctx);
    a.start();
    a.setMuted(true);
    const n = created.length;
    a.play("explosion");
    expect(created.length).toBe(n);
    a.setMuted(false);
    a.setVolume(0);
    a.play("explosion");
    expect(created.length).toBe(n);
  });
  it("plays auto-detonation only when its option is on", () => {
    const { ctx, created } = fakeContext();
    const a = createAudio(() => ctx);
    a.start();
    a.setAutoDetonationSound(false);
    const n = created.length;
    a.playAutoDetonation();
    expect(created.length).toBe(n);
    a.setAutoDetonationSound(true);
    a.playAutoDetonation();
    expect(created.length).toBeGreaterThan(n);
  });
  it("clamps volume and ignores non-numbers", () => {
    const a = createAudio(() => undefined);
    a.setVolume(5);
    expect(a.getSettings().volume).toBe(1);
    a.setVolume(-1);
    expect(a.getSettings().volume).toBe(0);
    a.setVolume(0.4);
    a.setVolume(Number.NaN);
    expect(a.getSettings().volume).toBe(0.4);
  });
  it("lets at most 5 effects start at one instant", () => {
    const { ctx, created } = fakeContext();
    const a = createAudio(() => ctx);
    a.start();
    a.play("launch");
    const perLaunch = created.length;
    for (let i = 0; i < 20; i++) a.play("launch");
    const launches = created.filter((c) => c === "createDelay").length;
    expect(launches).toBe(5);
    expect(perLaunch).toBeGreaterThan(0);
  });
  it("tunes the hum exactly: A 55 Hz, its fifth and octave, no detune (R8.13)", () => {
    expect(HUM_NOTES_HZ).toEqual([55, 82.5, 110]);
    const { ctx, hz, detune } = fakeContext();
    createAudio(() => ctx).start();
    for (const note of HUM_NOTES_HZ) expect(hz).toContain(note);
    expect(detune.every((d) => d === 0)).toBe(true);
  });
});

/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { playFrameSounds } from "../../../src/client/board/boardSound.js";
import { stepDefense } from "../../../src/client/board/defense.js";
import { createState, DEFAULT_CONFIG, enqueue, step } from "../../../src/client/board/queue.js";
import { createAudio } from "../../../src/client/audio/audio.js";
import type { BoardSound } from "../../../src/client/board/board.js";

/** Any property is a chainable stub, so synthesis runs without a browser. Records created nodes. */
function fakeContext(): { ctx: AudioContext; created: string[] } {
  const created: string[] = [];
  const node = (): unknown =>
    new Proxy(function () {}, { get: () => node(), set: () => true, apply: () => node() });
  const ctx = new Proxy(
    {},
    {
      get: (_t, p) => {
        if (p === "currentTime") return 0;
        if (p === "sampleRate") return 100;
        if (p === "state") return "running";
        if (p === "resume") return () => Promise.resolve();
        return () => {
          created.push(String(p));
          return node();
        };
      },
    },
  ) as unknown as AudioContext;
  return { ctx, created };
}

function recorder(): BoardSound & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    play: (n) => calls.push(n),
    playAutoDetonation: () => calls.push("auto"),
  };
}
const c = (score: number, shot: number, detonated: number) => ({ score, shot, detonated });

describe("playFrameSounds", () => {
  it("plays nothing when no counter rose", () => {
    const r = recorder();
    playFrameSounds(r, c(1, 2, 3), c(1, 2, 3));
    expect(r.calls).toEqual([]);
  });
  it("user hit plays the Explosion directly", () => {
    const r = recorder();
    playFrameSounds(r, c(0, 0, 0), c(1, 1, 0));
    expect(r.calls).toEqual(["explosion"]);
  });
  it("auto-defense hit (shot rises, score does not) plays the auto-detonation call", () => {
    const r = recorder();
    playFrameSounds(r, c(0, 0, 0), c(0, 1, 0));
    expect(r.calls).toEqual(["auto"]);
  });
  it("perimeter auto-detonation plays the auto-detonation call", () => {
    const r = recorder();
    playFrameSounds(r, c(0, 0, 0), c(0, 0, 2));
    expect(r.calls).toEqual(["auto", "auto"]);
  });
  it("one sound per hit or detonation, never more", () => {
    fc.assert(
      fc.property(fc.nat(5), fc.nat(5), fc.nat(5), (user, auto, det) => {
        const r = recorder();
        playFrameSounds(r, c(0, 0, 0), c(user, user + auto, det));
        expect(r.calls.length).toBe(user + auto + det);
        expect(r.calls.filter((x) => x === "explosion").length).toBe(user);
      }),
    );
  });
  it("a real auto-defense hit plays the auto-detonation call and no user Explosion", () => {
    const state = createState();
    enqueue(state, { id: "a", status: "blocked", origin: { lat: 51, lon: 10 } }, DEFAULT_CONFIG);
    const z = state.active[0];
    if (!z) throw new Error("no zombie spawned");
    z.detonateAt = 0.99; // so auto-defense, not the perimeter, ends it
    const r = recorder();
    for (let i = 0; i < 2000 && state.shot === 0; i++) {
      const before = { score: state.score, shot: state.shot, detonated: state.detonated };
      step(state, 50, DEFAULT_CONFIG);
      stepDefense(state, 50, 1000, 500, true);
      playFrameSounds(r, before, state);
    }
    expect(state.shot).toBe(1);
    expect(state.score).toBe(0);
    expect(r.calls).toEqual(["auto"]);
  });
});

describe("module honors the auto-detonation option", () => {
  it("auto-detonation call plays the Explosion only when the option is on", () => {
    const { ctx, created } = fakeContext();
    const a = createAudio(() => ctx);
    a.start();
    a.playAutoDetonation();
    const onCount = created.length;
    expect(onCount).toBeGreaterThan(0);
    a.setAutoDetonationSound(false);
    a.playAutoDetonation();
    expect(created.length).toBe(onCount);
  });
});

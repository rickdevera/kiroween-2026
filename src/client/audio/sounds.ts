/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Synthesized sounds (R8.6, R8.7, R9.2). Everything here is built from noise and oscillators.
 * No audio file, no sample, no network request. These functions know a time and an output node.
 * They are given no domain, event, or zombie.
 */
import { HUM_CYCLE_SECONDS } from "../scanlineConfig.js";
export type SoundName = "launch" | "explosion" | "intercept" | "interceptExplosion";

/** Everything a sound needs to build itself. */
export interface Kit {
  ctx: AudioContext;
  /** Where effects connect. */
  out: AudioNode;
  /** One buffer of white noise, looped by each noise source. */
  noise: AudioBuffer;
}

/** Seconds the missile flies in the Intercept before the Explosion starts. */
const FLIGHT_S = 0.45;
export const LAUNCH_S = 2.8;
export const EXPLOSION_S = 2.5;
const INTERCEPT_S = FLIGHT_S + EXPLOSION_S;
const SECOND_BLAST_S = 0.5;

/** Length in seconds of each sound. The overlap cap uses these. */
export const SOUND_DURATION_S: Record<SoundName, number> = {
  launch: LAUNCH_S,
  explosion: EXPLOSION_S,
  intercept: INTERCEPT_S,
  interceptExplosion: Math.max(INTERCEPT_S, SECOND_BLAST_S + EXPLOSION_S),
};

/** A buffer of white noise, about two seconds. */
export function makeNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 2);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function noiseSource(kit: Kit, t: number, dur: number): AudioBufferSourceNode {
  const s = kit.ctx.createBufferSource();
  s.buffer = kit.noise;
  s.loop = true;
  s.start(t, Math.random());
  s.stop(t + dur);
  return s;
}

function filter(kit: Kit, type: BiquadFilterType, freq: number, q = 0.7): BiquadFilterNode {
  const f = kit.ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

/** A gain node that follows the given [secondsFromT, level] points, starting silent. */
function envelope(kit: Kit, t: number, points: ReadonlyArray<readonly [number, number]>): GainNode {
  const g = kit.ctx.createGain();
  g.gain.setValueAtTime(0, t);
  for (const [at, level] of points) g.gain.linearRampToValueAtTime(level, t + at);
  return g;
}

function osc(kit: Kit, type: OscillatorType, freq: number, t: number, dur: number): OscillatorNode {
  const o = kit.ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.start(t);
  o.stop(t + dur);
  return o;
}

/**
 * Launch (R8.9), about 2.8 s: a 0.4 s noise whoosh in three bands (low roar, mid whoosh,
 * reversed hiss), an 8 Hz shake for the first 0.2 s, and an echo that swells to a peak, then fades.
 */
export function playLaunch(kit: Kit, t: number): void {
  const { ctx } = kit;
  const bus = ctx.createGain();
  bus.gain.value = 1;
  // 8 Hz shake for the first 0.2 s: the bus level wobbles, then settles back to 1.
  const shake = osc(kit, "sine", 8, t, 0.2);
  const shakeDepth = ctx.createGain();
  shakeDepth.gain.value = 0.5;
  shake.connect(shakeDepth).connect(bus.gain);
  const bands: Array<[BiquadFilterNode, GainNode]> = [
    [
      filter(kit, "lowpass", 220),
      envelope(kit, t, [
        [0.05, 0.9],
        [0.4, 0],
      ]),
    ],
    [
      filter(kit, "bandpass", 1100, 1),
      envelope(kit, t, [
        [0.1, 0.5],
        [0.4, 0],
      ]),
    ],
    // Reversed hiss: it builds up and then stops, the opposite of a normal decay.
    [
      filter(kit, "highpass", 4500),
      envelope(kit, t, [
        [0.38, 0.35],
        [0.4, 0],
      ]),
    ],
  ];
  for (const [f, g] of bands) {
    noiseSource(kit, t, 0.4).connect(f).connect(g).connect(bus);
  }
  bus.connect(kit.out);
  // Echo: the wet level swells to a peak at 0.9 s and fades out by 2.8 s.
  const delay = ctx.createDelay(1);
  delay.delayTime.value = 0.18;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.55;
  const tone = filter(kit, "lowpass", 2500);
  const wet = envelope(kit, t, [
    [0.9, 0.8],
    [LAUNCH_S, 0],
  ]);
  bus.connect(delay);
  delay.connect(tone);
  tone.connect(feedback).connect(delay);
  tone.connect(wet).connect(kit.out);
}

/**
 * Explosion (R8.10), about 2.5 s: a wide blast, a thunder roll, debris pops and three deep
 * cycling tones. There is no thump: no pitch-dropping sine.
 */
export function playExplosion(kit: Kit, t: number, impact = false): void {
  const { ctx } = kit;
  // Wide blast: broadband noise whose top end closes down.
  const blastFilter = filter(kit, "lowpass", 6000);
  blastFilter.frequency.setValueAtTime(6000, t);
  blastFilter.frequency.exponentialRampToValueAtTime(300, t + 1.2);
  noiseSource(kit, t, 1.4)
    .connect(blastFilter)
    .connect(
      envelope(kit, t, [
        [0.01, 0.8],
        [1.4, 0],
      ]),
    )
    .connect(kit.out);
  // Thunder roll: low noise that swells and ebbs.
  noiseSource(kit, t, EXPLOSION_S)
    .connect(filter(kit, "lowpass", 150))
    .connect(
      envelope(kit, t, [
        [0.1, 0.9],
        [0.5, 0.4],
        [0.8, 0.8],
        [1.3, 0.3],
        [1.6, 0.5],
        [EXPLOSION_S, 0],
      ]),
    )
    .connect(kit.out);
  // Debris pops: short noise bursts at random times.
  for (let i = 0; i < 10; i++) {
    const at = t + 0.1 + Math.random() * 1.7;
    const f = filter(kit, "bandpass", 800 + Math.random() * 2200, 2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.3, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.04);
    noiseSource(kit, at, 0.05).connect(f).connect(g).connect(kit.out);
  }
  // Three deep tones, each swelling and fading at its own rate.
  const toneBus = envelope(kit, t, [
    [0.05, 1],
    [EXPLOSION_S, 0],
  ]);
  toneBus.connect(kit.out);
  for (const [freq, rate] of [
    [45, 1.3],
    [60, 1.7],
    [75, 2.1],
  ] as const) {
    const g = ctx.createGain();
    g.gain.value = 0.15;
    const lfo = osc(kit, "sine", rate, t, EXPLOSION_S);
    const depth = ctx.createGain();
    depth.gain.value = 0.12;
    lfo.connect(depth).connect(g.gain);
    osc(kit, "sine", freq, t, EXPLOSION_S).connect(g).connect(toneBus);
  }
  if (impact) playGlassAndSizzle(kit, t);
}

/** Glass-break pings and a sizzle at the moment of impact (R8.11). */
function playGlassAndSizzle(kit: Kit, t: number): void {
  const { ctx } = kit;
  for (let i = 0; i < 12; i++) {
    const at = t + Math.random() * 0.4;
    const len = 0.04 + Math.random() * 0.08;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + len);
    osc(kit, "triangle", 2500 + Math.random() * 6500, at, len)
      .connect(g)
      .connect(kit.out);
  }
  noiseSource(kit, t, 0.25)
    .connect(filter(kit, "highpass", 5000))
    .connect(
      envelope(kit, t, [
        [0.005, 0.3],
        [0.25, 0],
      ]),
    )
    .connect(kit.out);
  // Sizzle: high noise with a crackling level, stepped every 20 ms for a second.
  const crackle = ctx.createGain();
  crackle.gain.setValueAtTime(0, t);
  for (let i = 0; i < 50; i++) {
    crackle.gain.setValueAtTime(Math.random() * 0.25 * (1 - i / 50), t + i * 0.02);
  }
  crackle.gain.setValueAtTime(0, t + 1);
  noiseSource(kit, t, 1)
    .connect(filter(kit, "highpass", 7000))
    .connect(crackle)
    .connect(kit.out);
}

/** Intercept (R8.11): the Launch, then the Explosion with glass-break and sizzle at impact. */
export function playIntercept(kit: Kit, t: number): void {
  playLaunch(kit, t);
  playExplosion(kit, t + FLIGHT_S, true);
}

/** Intercept + Explosion (R8.12): the Intercept plus a second Explosion 0.5 s later. */
export function playInterceptExplosion(kit: Kit, t: number): void {
  playIntercept(kit, t);
  playExplosion(kit, t + SECOND_BLAST_S);
}

export const PLAYERS: Record<SoundName, (kit: Kit, t: number) => void> = {
  launch: (kit, t) => playLaunch(kit, t),
  explosion: (kit, t) => playExplosion(kit, t),
  intercept: playIntercept,
  interceptExplosion: playInterceptExplosion,
};

/** Hum notes in Hz: A (55), its fifth (82.5) and its octave (110). Exact, no detuning (R8.13). */
export const HUM_NOTES_HZ = [55, 82.5, 110] as const;
/**
 * Seconds for one swell of the hum, and for one change of its tone. The swell reads the shared
 * HUM_CYCLE_SECONDS, so the scanline rolling bar cannot drift from it (R9.4).
 */
export const HUM_SWELL_S = HUM_CYCLE_SECONDS;
export const HUM_TONE_S = 30;

/**
 * Ambient hum (R8.13). The oscillators run until the page closes. The returned gain node is its
 * on/off switch. Level swells over a 20 s cycle, and the filter opens and closes over a 30 s
 * cycle, which changes the tone.
 */
export function createHum(kit: Kit): GainNode {
  const { ctx } = kit;
  const power = ctx.createGain();
  power.gain.value = 0;
  power.connect(kit.out);
  const swell = ctx.createGain();
  swell.gain.value = 0.6;
  swell.connect(power);
  const tone = filter(kit, "lowpass", 300);
  tone.connect(swell);
  const swellLfo = ctx.createOscillator();
  swellLfo.frequency.value = 1 / HUM_SWELL_S;
  const swellDepth = ctx.createGain();
  swellDepth.gain.value = 0.4;
  swellLfo.connect(swellDepth).connect(swell.gain);
  swellLfo.start();
  const toneLfo = ctx.createOscillator();
  toneLfo.frequency.value = 1 / HUM_TONE_S;
  const toneDepth = ctx.createGain();
  toneDepth.gain.value = 200;
  toneLfo.connect(toneDepth).connect(tone.frequency);
  toneLfo.start();
  for (const hz of HUM_NOTES_HZ) {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = hz;
    o.detune.value = 0;
    const g = ctx.createGain();
    g.gain.value = 0.3;
    o.connect(g).connect(tone);
    o.start();
  }
  return power;
}

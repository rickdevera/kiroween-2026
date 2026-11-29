/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
/**
 * Real-data tuning, in one place. Source: data/capture/capture.jsonl (121021 events over 48.6 h,
 * 13246 blocked, 107775 allowed), as summarised in docs/execution/packet-lead-7ecfdbf4.md.
 */

/** Threat Level 4 from 0.10: the 60 s block rate median is 0.074 and p75 is 0.133; 62.8% of events sit below. */
export const THREAT_LEVEL_4_FLOOR = 0.1;
/** Threat Level 3 from 0.20: 14.7% of events are at or above 0.20 (about p85); hourly peaks of 18-20% sit here. */
export const THREAT_LEVEL_3_FLOOR = 0.2;
/** Threat Level 2 from 0.30: 8.7% of events are at or above 0.30 (about p91). */
export const THREAT_LEVEL_2_FLOOR = 0.3;
/** Threat Level 1 from 0.50: 1.8% of events (about p98); the observed maximum is 0.736. */
export const THREAT_LEVEL_1_FLOOR = 0.5;

/** Zombie cap 40: zombie life is about 2.6-3.65 s, so 40 sustains about 13 per second; blocked p99 is 32 per 1 s, max 53. */
export const ZOMBIE_CAP = 40;
/** Allowed arc cap 10: arc life is 2.5 s, so 10 sustains 4 per second; allowed p90 is 12 per 1 s, p99 55, max 764. */
export const ALLOWED_ARC_CAP = 10;
/** Once at the zombie cap, draw 1 in 4 further blocked events: the 53 per second peak / 4 = 13, the sustainable rate. */
export const ZOMBIE_SAMPLE_EVERY = 4;
/** Once at the arc cap, draw 1 in 10 further allowed events: the 55 per second p99 / 10 = 5.5 per second. */
export const ALLOWED_SAMPLE_EVERY = 10;
/** Threat Level HUD (R6.6): a level change must last this long on the wall clock before the pulse starts or stops. */
export const ALERT_HOLD_MS = 2000;
/** HUD pulses per second at Threat Level 2 (R6.6). */
export const PULSE_RATE_LEVEL_2 = 1;
/** HUD pulses per second at Threat Level 1 (R6.6). */
export const PULSE_RATE_LEVEL_1 = 1.5;
/** The HUD never pulses faster than this, per second (R6.6). */
export const PULSE_RATE_MAX = 2;
/** All flashing on screen together, HUD pulse and The Fallen panel, stays within this many in any second (R6.6, R12.4). */
export const FLASH_BUDGET_PER_S = 3;
/** The Fallen panel (R12.3): at most this many faces wait in the queue; the oldest is dropped. */
export const FALLEN_QUEUE_CAP = 3;
/** The Fallen panel (R12.3): no face is shown more than this long after its zombie was destroyed. */
export const FALLEN_MAX_LAG_MS = 2000;
/** The Fallen panel (R12.4): faces are shown at least this far apart. */
export const FALLEN_MIN_SPACING_MS = 1000;
/** The Fallen panel (R12.9): crossfade between faces, and the fade out when the queue is empty. */
export const CROSSFADE_MS = 400;
/** The Fallen panel (R12.2): a face is held this long after it is shown before it may fade out. */
export const FALLEN_HOLD_MS = 1000;
/** The Fallen panel flash (R12.4): peak strength of the brightening, as an overlay alpha. Below 1, so never full white. */
export const FALLEN_FLASH_PEAK = 0.4;
/** The Fallen panel flash (R12.2): how long the brightening on the incoming face lasts. */
export const FALLEN_FLASH_MS = 250;
/** Attract mode (R8.31): the instructions popover shows this long in each cycle, on the wall clock. */
export const ATTRACT_SHOW_MS = 10000;
/** Attract mode (R8.31): then hides this long while the board keeps running, and the cycle repeats. */
export const ATTRACT_HIDE_MS = 20000;
/** Attract mode (R8.32): starts again after this long with no click, tap or key press. */
export const ATTRACT_IDLE_MS = 60000;

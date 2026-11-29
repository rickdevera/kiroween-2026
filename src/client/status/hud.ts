/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { threatLevelLabel } from "./alert.js";
import type { StatusSnapshot } from "./status.js";

/** Text for the corner HUD: "Threat Level n: LABEL" and Pi-hole totals only (R6.4, R6.5). */
export function hudText(snap: StatusSnapshot): string {
  const t = snap.totals;
  return (
    threatLevelLabel(snap.threatLevel) +
    " | Q " +
    t.queries +
    " | Blocked " +
    t.blocked +
    " | Allowed " +
    t.allowed
  );
}

/** Accessible name for the HUD button. */
export function hudLabel(snap: StatusSnapshot): string {
  const t = snap.totals;
  return (
    threatLevelLabel(snap.threatLevel) +
    ". " +
    t.queries +
    " queries, " +
    t.blocked +
    " blocked, " +
    t.allowed +
    " allowed. Open insights."
  );
}

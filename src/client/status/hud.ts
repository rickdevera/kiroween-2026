/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import type { StatusSnapshot } from "./status.js";

/** Text for the corner HUD: DEFCON and Pi-hole totals only (R6.4). */
export function hudText(snap: StatusSnapshot): string {
  const t = snap.totals;
  return (
    "DEFCON " +
    snap.defcon +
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
    "DEFCON " +
    snap.defcon +
    ". " +
    t.queries +
    " queries, " +
    t.blocked +
    " blocked, " +
    t.allowed +
    " allowed. Open insights."
  );
}

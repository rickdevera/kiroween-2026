<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# RFE-005: The Fallen panel becomes a face matrix with a hit count per face

status: merged with RFE-006 into requirements.md, design.md and tasks.md (2026-11-30); code, tests and docs still to do; see section 9

## 1. Finding

Regression issue **RI-1** (`.kiro/specs/zwacs/rfe/regression-issues.md`), found by the human in the regression before `approve git commit` on uuid 99311ce6: "The zombie images do not keep up with the hits." The code behaves as specified. R12.4 shows at most one face per second, R12.3 keeps at most 3 queued faces and drops any face older than 2 s, and R12.7 counts every destruction. At 20x replay many zombies die each second, so most faces are dropped and Confirmed hits runs far ahead of the faces.

The human chose alternative B (recorded in `docs/execution/packet-lead-48dc088e.md`, "Human answers recorded for this uuid"):

- a smaller matrix of the zombie faces, one cell per face in the manifest, each cell showing its own hit count;
- placed in an open area of the map on the left;
- a smaller font ratio than today's panel;
- each count rolls over after 999 (999, then 0).

The human clarified the count display in the Lead session after regression on uuid 48dc088e (human patch): each cell's count is always shown as exactly 3 digits, zero-padded, from `000` to `999`. After `999` it wraps to `000`. The matrix is fixed width, so a count never takes more than 3 digits.

The manifest has 10 faces today (`data/zombie-face-manifest.json`). Faces are assigned by launch order (R4.5, R4.6): a zombie's `faceIndex` is the board's launch counter `faceSeq` (`src/client/board/queue.ts:79`), and its face is manifest entry `faceIndex mod` the face count (`src/client/board/types.ts:39`). So every destroyed zombie that carries a face index falls in exactly one cell, and no face has to be dropped.

Today's panel, for reference: `#corner-left` sits 12px from the left and 22px from the bottom (`src/client/index.html:211-221`). `#fallen` is 96px wide with a 72px face (`src/client/index.html:222-246`) and an 11px bold monospace count (`src/client/index.html:247-251`), so the count font is about 0.15 of the face height. The legend sits directly below the panel in the same stack (`src/client/index.html:252-281`). Both are hidden at `max-width: 700px` or `max-height: 420px` (`src/client/index.html:285-291`). Confirmed hits counts every destruction, with Halloween mode on or off; faces are queued only with it on (`src/client/fallen/timing.ts:76-87`).

This RFE changes R12.1-R12.4, R12.6, R12.7 and R12.9, and design.md "The Fallen panel". These rules stay: the panel gets face indexes only, never a domain (R12.1); the panel and its counts change no Pi-hole total, game score or Threat Level (R12.8); no pointer capture (R12.6); Halloween mode only (R9.7); reduced motion (R8.3, R12.5); the 3-flashes-per-second budget shared with the HUD pulse (R12.4, R6.6); clear of the HUD, the top-right buttons, the drawer, the R8.29 title and popover, and the legend.

Where the human's words leave a point open, the proposed text below carries the recommendation and marks it `[OQ n]`. Each one is listed in section 7 and is not decided.

## 2. Current spec text

| File | Location | Current text (exact) |
|---|---|---|
| requirements.md | R12 heading and user story (lines 166-167) | `### R12. The Fallen panel` / `**User story:** As a viewer, I want a brief memorial of each zombie that dies, with a running count of confirmed hits.` |
| requirements.md | R12.1 (line 169) | `1. WHERE Halloween mode is on (R9.7), THE SYSTEM SHALL show a translucent panel in the lower-left corner of the map. The panel SHALL show the face image of a destroyed zombie, and SHALL show no other text except the Confirmed hits count (R12.7). The face SHALL be the one the zombie was launched with (R4.5), and the panel SHALL NOT receive the domain name.` |
| requirements.md | R12.2 (line 170) | `2. WHEN a zombie is destroyed, THE SYSTEM SHALL queue its face. THE SYSTEM SHALL show it after the explosion finishes (about EXPLOSION_DURATION_MS) with a gentle brightness flash on the incoming face, then hold it, then fade it. Panel timing uses the wall clock, not replay time.` |
| requirements.md | R12.3 (line 171) | `3. THE SYSTEM SHALL cap the queue at 3 entries and SHALL NOT show a face more than 2 s after its destruction. WHEN a limit is reached, THE SYSTEM SHALL drop the oldest entry. Dropped faces SHALL NOT change any counter.` |
| requirements.md | R12.4 (line 172) | `4. THE SYSTEM SHALL space faces at least 1 s apart, SHALL use a flash that never reaches full white, and SHALL keep total flashing, including the HUD pulse (R6.6), within 3 flashes in any second.` |
| requirements.md | R12.5 (line 173), unchanged | `5. WHERE reduced motion is on, THE SYSTEM SHALL use a fade only, with no brightness flash (R8.3).` |
| requirements.md | R12.6 (line 174) | `6. THE SYSTEM SHALL NOT intercept pointer input over the panel, SHALL hide it on small screens, and SHALL keep it clear of the HUD (top left), the settings and mute buttons (top right) and the drawer.` |
| requirements.md | R12.7 (line 175) | `7. THE SYSTEM SHALL show a "Confirmed hits" count on the panel: the number of zombies drawn and then destroyed on the board, by user shot, by auto-defense missile or by perimeter detonation (R5.2, R5.3, R5.4). It SHALL be separate from the Pi-hole totals and the game score and SHALL NOT change either (R6.2). Because of the cap and sampling (R4.4), it MAY be lower than the Pi-hole blocked total, and SHALL be labelled "Confirmed hits". The count SHALL be readable text, not a live region, and SHALL stay visible between faces.` |
| requirements.md | R12.8 (line 176), unchanged | `8. THE SYSTEM SHALL keep the panel and the count from changing any Pi-hole statistic, the game score or the Threat Level.` |
| requirements.md | R12.9 (line 177) | ``9. THE SYSTEM SHALL change from one face to the next with a crossfade of `CROSSFADE_MS` (400): the outgoing face fades out while the incoming face fades in, with no blank frame and no hard cut between them, and the two opacities add to 1 throughout. WHEN the queue is empty, THE SYSTEM SHALL fade the last face out over `CROSSFADE_MS`. Under reduced motion the crossfade stays (it is a fade, R8.3).`` |
| requirements.md | R8.29 (line 130), unchanged unless OQ 6 moves the legend | `29. THE SYSTEM SHALL place the title and its (i) button at the top center of the board, with the source label and replay clock directly below the title, and the instructions popover at the bottom center. All of them SHALL sit below the drawer in stacking order and clear of the HUD (top left), the mute and settings buttons (top right) and The Fallen panel and legend (lower left, R12.6). At any width, the title SHALL NOT overlap the HUD or the top-right buttons, and at any width where The Fallen panel or legend is shown, the popover SHALL NOT overlap them.` |
| design.md | Threat Level HUD (line 179), unchanged | `- The pulse is a CSS animation, off under reduced motion (R6.7). A shared flash budget with The Fallen panel keeps the screen within 3 flashes per second (R12.4).` |
| design.md | Threat Level HUD (line 181) | `- The hold, the pulse and The Fallen panel run on the wall clock, not replay time (R6.6, R12.2).` |
| design.md | The Fallen panel (line 189) | ``- One DOM element, lower left, `pointer-events: none`, below the HUD and drawer, hidden on small screens. It holds two stacked face layers (for the crossfade) and the Confirmed hits count (R12.1, R12.6, R12.9).`` |
| design.md | The Fallen panel (line 190) | ``- Input: the board builds a per-frame list of the zombies destroyed in that frame (by user shot, auto-defense missile or perimeter detonation), each with the face it launched with, never the domain. Today the board only compares counters before and after each frame (`score`, `shot`, `detonated`), which do not say which zombie died, so this list is new work (R12.2). The panel shows each zombie's own launch face (R4.5) and does not depend on how faces are chosen.`` |
| design.md | The Fallen panel (line 191) | ``- Queue and timing are pure functions of (now, queue state), with constants in one place: queue length 3, max lag 2000 ms, min spacing 1000 ms, `CROSSFADE_MS` 400, flash peak and duration, delay after explosion (EXPLOSION_DURATION_MS). One function returns each layer's opacity and flash level at time `now`, so it can be tested without the browser (R12.2-R12.5).`` |
| design.md | The Fallen panel (line 192) | `- Confirmed hits: a counter incremented on the destruction event, independent of the status engine, the Threat Level and game score (R12.7, R12.8).` |
| tasks.md | Phase 5j (line 111) | `- [x] The Fallen panel: lower left, queue, delay after explosion, flash, crossfade between faces, fade out when empty, reduced-motion fade only, hidden on small screens, clear of HUD and drawer (R12.1-R12.6, R12.9)` |
| tasks.md | Phase 5j (line 112) | `- [x] Property-based tests for the panel timing: queue length never exceeds 3; no face shown later than 2 s; spacing never under 1 s; flashes plus HUD pulses never exceed 3 per second; the two layers' opacities add to 1 during a crossfade and the panel never goes blank between two consecutive faces; dropped faces never change counters (R12.3, R12.4, R12.8, R12.9)` |
| tasks.md | Phase 5j (line 113), unchanged | `- [x] Property-based test: Halloween mode and the panel never change Pi-hole totals, game score or Threat Level (R5.5, R6.2, R12.8)` |

## 3. Proposed text

The panel keeps its name here. RFE-006 renames it; see open question 9.

**requirements.md R12 user story (line 167)**, replace with:
> **User story:** As a viewer, I want to see every zombie face that has been destroyed and how many times, with a running count of confirmed hits.

**requirements.md R12.1**, replace with:
> 1. WHERE Halloween mode is on (R9.7), THE SYSTEM SHALL show a translucent panel on the left side of the map [OQ 4] holding a matrix of the zombie face set: one cell per face in the manifest, in manifest order, and no other cells. Each cell SHALL show that face's image and a hit count. The panel SHALL show no other text except the Confirmed hits count (R12.7) [OQ 2]. The panel SHALL receive face indexes only, never the domain name.

**requirements.md R12.2**, replace with:
> 2. WHEN a zombie that carries a face (R4.5) is destroyed, THE SYSTEM SHALL add 1 to the hit count of that face's cell (face index mod the face count). The count SHALL change after the explosion finishes (about EXPLOSION_DURATION_MS) [OQ 5]. Panel timing uses the wall clock, not replay time.

**requirements.md R12.3**, replace with:
> 3. Each cell's hit count SHALL start at 0 when the board starts and SHALL roll over after 999: the count after 999 is 0. THE SYSTEM SHALL always show each cell's count as exactly 3 digits, zero-padded, from `000` to `999`; after `999` it SHALL show `000`. The matrix SHALL be fixed width, so a count never takes more than 3 digits. No destruction SHALL be dropped from the cell counts. Rollover SHALL NOT change any other counter.

**requirements.md R12.4**, replace with:
> 4. A cell SHALL NOT flash or change brightness when its count changes; only the number changes [OQ 5]. THE SYSTEM SHALL keep total flashing on the screen, including the HUD pulse (R6.6), within 3 flashes in any second.

**requirements.md R12.5**: unchanged. With no cell flash, reduced motion changes nothing in the panel; the rule stays for any later flash.

**requirements.md R12.6**, replace with:
> 6. THE SYSTEM SHALL size each cell smaller than today's single face, with a count font smaller than today's panel count [OQ 3]. THE SYSTEM SHALL NOT intercept pointer input over the panel, SHALL hide it on small screens [OQ 4], and SHALL keep it clear of the HUD (top left), the settings and mute buttons (top right), the drawer, the title and instructions popover (R8.29) and the legend.

**requirements.md R12.7**, replace with:
> 7. THE SYSTEM SHALL show a "Confirmed hits" count on the panel: the number of zombies drawn and then destroyed on the board, by user shot, by auto-defense missile or by perimeter detonation (R5.2, R5.3, R5.4). It SHALL be separate from the Pi-hole totals and the game score and SHALL NOT change either (R6.2). Because of the cap and sampling (R4.4), it MAY be lower than the Pi-hole blocked total, and SHALL be labelled "Confirmed hits". It SHALL NOT roll over [OQ 2], so after any cell rolls over it no longer equals the sum of the cells. The count and every cell count SHALL be readable text, not a live region.

**requirements.md R12.8**: unchanged.

**requirements.md R12.9**, replace with:
> 9. THE SYSTEM SHALL show every cell at full opacity while the panel is shown. There is no queue, no crossfade and no fade out between faces.

**requirements.md R8.29**: unchanged if the legend stays lower left and the panel is placed so the popover rule still holds [OQ 6]. If the panel leaves the lower-left corner, "The Fallen panel and legend (lower left, R12.6)" becomes "The Fallen panel (left side, R12.6) and legend (lower left)".

**design.md line 181**, replace with:
> - The hold, the pulse and The Fallen panel's count updates run on the wall clock, not replay time (R6.6, R12.2).

**design.md line 179**: unchanged. The panel no longer takes flashes, but the shared budget stays in place for the HUD pulse (R12.4).

**design.md line 189**, replace with:
> - One DOM element on the left side of the map [OQ 4], `pointer-events: none`, below the HUD and drawer, hidden on small screens. It holds a grid with one cell per manifest face, in manifest order, 2 columns and as many rows as needed [OQ 3], and the Confirmed hits count below the grid. Each cell is a face image and its count, shown as exactly 3 zero-padded digits (`000` to `999`); the grid is fixed width (R12.1, R12.3, R12.6).

**design.md line 190**, replace with:
> - Input: the board's per-frame list of destroyed zombies (by user shot, auto-defense missile or perimeter detonation), each with its launch face index, never the domain (R12.2). The cell is `faceIndex mod` the face count (R4.5). A destruction with no face index adds to Confirmed hits only [OQ 7].

**design.md line 191**, replace with:
> - Counts are pure functions of (state, destruction list): one array of counts, length equal to the face count, each in 0..999, incremented with rollover `(n + 1) mod 1000`, displayed zero-padded to 3 digits (`String(n).padStart(3, '0')`). A count changes `EXPLOSION_DURATION_MS` after its destruction [OQ 5]. Constants in `src/client/tuning.ts`: the rollover limit (999) and the cell and font sizes. No queue, no spacing, no crossfade, no flash, so it is tested without the browser (R12.2-R12.4).

**design.md line 192**, replace with:
> - Confirmed hits: a counter incremented on the destruction event, independent of the status engine, the Threat Level and game score. It does not roll over (R12.7, R12.8) [OQ 2].

**tasks.md line 111**, replace with (unchecked, since the code does not do this yet):
> - [ ] The Fallen panel: face matrix on the left, one cell per manifest face with its own hit count shown as 3 zero-padded digits and rolling over after 999 to 000, fixed width, smaller cells and font, no flash, hidden on small screens, clear of HUD, top-right buttons, drawer, title, popover and legend (R12.1-R12.4, R12.6, R12.7, R12.9)

**tasks.md line 112**, replace with (unchecked):
> - [ ] Property-based tests for the panel counts: every destruction with a face index adds 1 to exactly one cell; each count stays in 0..999 and the count after 999 is 0; each shown count is exactly 3 digits, `000` to `999`; the cell count equals that face's destructions mod 1000; Confirmed hits equals all destructions; flashes plus HUD pulses never exceed 3 per second; the counts never change Pi-hole totals, game score or Threat Level (R12.2-R12.4, R12.7, R12.8)

## 4. Spec files to update (contract)

| File | Line or section |
|---|---|
| `.kiro/specs/zwacs/requirements.md` | R12 user story (line 167) |
| `.kiro/specs/zwacs/requirements.md` | R12.1 (line 169) |
| `.kiro/specs/zwacs/requirements.md` | R12.2 (line 170) |
| `.kiro/specs/zwacs/requirements.md` | R12.3 (line 171) |
| `.kiro/specs/zwacs/requirements.md` | R12.4 (line 172) |
| `.kiro/specs/zwacs/requirements.md` | R12.6 (line 174) |
| `.kiro/specs/zwacs/requirements.md` | R12.7 (line 175) |
| `.kiro/specs/zwacs/requirements.md` | R12.9 (line 177) |
| `.kiro/specs/zwacs/requirements.md` | R8.29 (line 130), only if OQ 4 or OQ 6 moves the panel or legend |
| `.kiro/specs/zwacs/design.md` | Threat Level HUD (line 181) |
| `.kiro/specs/zwacs/design.md` | The Fallen panel (lines 189-192) |
| `.kiro/specs/zwacs/tasks.md` | Phase 5j (lines 111-112) |

## 5. Steering to update (not contract)

None. No file under `.kiro/steering/` names The Fallen panel, R12 or the face counts (`git grep -n -i fallen -- .kiro/steering` returns nothing).

## 6. Other files affected (for a later uuid, not changed now)

| Path | What |
|---|---|
| `src/client/fallen/timing.ts` | Queue, spacing, crossfade and flash state (lines 18-215) are replaced by a per-face count array with rollover. `confirmedHits` stays. |
| `src/client/fallen/panel.ts` | Paints one cell per manifest face (image and count) instead of two crossfading layers; no flash request to the budget. |
| `src/client/fallen/legend.ts` | Unchanged in content; its placement depends on OQ 6. |
| `src/client/index.html` | `#corner-left`, `#fallen`, `#fallen-faces` and `#fallen p` styles and markup (lines 207-291, 553-569): grid of cells, smaller face and font, new position on the left. |
| `src/client/main.ts` | Panel creation (lines 374-378) and the popover clearance (line 226) if the panel leaves the corner stack. |
| `src/client/faces/faces.ts`, `src/client/faces/faceAssets.ts` | Cells need each manifest face by index and the R4.8 fallback image; the API likely covers it, to confirm. |
| `src/client/tuning.ts` | `FALLEN_QUEUE_CAP`, `FALLEN_MAX_LAG_MS`, `FALLEN_MIN_SPACING_MS`, `FALLEN_HOLD_MS`, `FALLEN_FLASH_PEAK`, `FALLEN_FLASH_MS` (lines 37-50) removed or replaced by the rollover limit and cell sizes. |
| `src/client/settings/info.ts` | `popoverMaxWidth` (lines 64-72) reserves space right of the corner stack; it changes if the panel moves (OQ 4, OQ 6). |
| `src/client/status/flashBudget.ts` | Comment at line 13 names the panel's flash; update if the panel no longer flashes. |

## 7. Open questions for the human

1. **Replace the single face, or keep it beside the matrix?** Recommended and in the proposed text: replace it. Keeping it keeps the queue and drop rules that caused RI-1, and two face displays crowd the left side.
2. **Does "Confirmed hits" stay, and does it also roll over?** After any cell rolls over, the cells no longer add up to it. Recommended and in the proposed text: keep it, and do not roll it over, so it stays the true total R12.7 defines; R12.7 says it no longer equals the sum. Other choices: roll it over at 999 too (it still would not equal the sum), or remove it.
3. **Grid shape and size, for 10 faces and for a manifest of another size; and what "smaller font ratio" means.** Recommended and in the proposed text: 2 columns, `ceil(n / 2)` rows (5 rows for 10 faces), so the panel is a narrow column on the left. Cell face size about 40px (today 72px) and count font 9px bold monospace (today 11px), the same font for Confirmed hits. Note: 9px on a 40px face is a larger font-to-face ratio (about 0.23) than today's 11px on 72px (about 0.15). If "smaller font ratio" means a smaller font-to-face ratio, the face must stay larger (for example 64px with 9px). The human picks the reading.
4. **What "open area of the map on the left" means at each width, and on small screens.** Recommended and in the proposed text: the left edge, 12px in, vertically centered between the HUD's bottom edge and the legend's top edge. On the board's world map that is over the Pacific, where few origins are drawn. When the space between the HUD and the legend is too short for the grid, hide the panel. Keep today's small-screen rule (`max-width: 700px` or `max-height: 420px` hides it). Another choice: keep it in today's lower-left corner stack, above the legend.
5. **Does a cell mark its change, and how does that fit the flash budget?** Recommended and in the proposed text: no flash and no brightness change; only the number changes, `EXPLOSION_DURATION_MS` after the destruction, so the panel uses none of the 3-per-second budget and R12.5 has nothing to remove. Another choice: a brightness flash taken from the shared budget with `tryFlash`, skipped when the budget is spent (most updates at 20x would get no flash). Also open: whether the count should change at once instead of after the explosion.
6. **Does the legend move?** Recommended: no. It stays lower left as today, outside the panel's column, and R8.29 still names it. If the panel stays in the corner stack (OQ 4 other choice), the legend stays directly below it as today.
7. **A destroyed zombie with no face index.** `Destruction.faceIndex` is optional (`src/client/board/types.ts:58-61`). Recommended and in the proposed text: it adds to Confirmed hits only, no cell.
8. **Counting while Halloween mode is off, and reset.** Confirmed hits counts with Halloween mode off today (`src/client/fallen/timing.ts:76-87`). Recommended: the cell counts do the same, so turning Halloween mode back on shows the counts so far, and all counts start at 0 only when the board starts (page load). Another choice: reset the cells when Halloween mode turns off.
9. **Name.** RFE-006 renames the panel to "Whacked!". Recommended: apply RFE-006 together with this RFE, so the merged spec text says "the Whacked! panel" and this RFE's text is read with that name.
10. **Count display.** Answered by the human (Lead session, after regression on uuid 48dc088e): each cell's count is always exactly 3 digits, zero-padded, `000` to `999`, and after `999` it wraps to `000`. The matrix is fixed width, so a count never takes more than 3 digits. This replaces the earlier recommendation of a plain number with no leading zeros; the proposed text (R12.3, design.md lines 189 and 191) carries it. Faces that fail to load show the R4.8 default face with their own count.

## 8. Tests affected

- `tests/client/fallen/timing.test.ts`: the constants block (lines 36-50), the timing block (lines 52-105) and the property block (lines 155 onward) test the queue, spacing, lag, crossfade and flash. They are replaced by tests of the count array: one cell per destruction, rollover at 999, Confirmed hits equals all destructions and does not roll over (per OQ 2), and no flash request (per OQ 5).
- `tests/client/board/halloween.test.ts:121-192`: the "change no statistic" property uses `createFallen`, `recordDestroyed`, `stepFallen` and `fallenView`. It stays as a property (R12.8) and is rewritten against the new count API.
- `tests/client/fallen/legend.test.ts:158-160`: asserts the `#fallen` 0.3 background and the high-contrast 0.85 background. Stays if the panel keeps those backgrounds.
- `tests/client/settings/info.test.ts:193`: "where The Fallen panel or legend is shown, the popover never overlaps them". Stays; its boxes change if the panel moves (OQ 4, OQ 6).
- `tests/client/status/flashBudget.test.ts` and `tests/client/status/alert.test.ts`: unchanged. The budget stays for the HUD pulse.

## 9. Decisions and merge (2026-11-30)

RFE-005 and RFE-006 were merged together into requirements.md, design.md and tasks.md as one combined text: the face matrix from RFE-005 with the "Whacked!" title from RFE-006. Where the two RFEs rewrote the same line (R12.1, design.md 181 and 189, tasks.md 111), the merged text is the combined one, not either RFE's text alone.

Answered by the human:
- Size (RFE-005 OQ 3): the panel gets smaller, so its text scales down with it. Merged as about 40px cell faces and 9px text for the title, cell counts and Confirmed hits, with a 9px minimum, because scaling the old 11px-on-72px ratio to a 40px cell would give an unreadable 6px. Sizes are set in one place in `src/client/tuning.ts`.
- Placement (RFE-005 OQ 4): left edge, vertically centered between the HUD and the legend; hidden on small screens and when that space is too short. R8.29 now says "the Whacked! panel (left side, R12.6) and legend (lower left)".
- Cell change (RFE-005 OQ 5): a brief brightness flash, below full white, taken from the shared flash budget (`tryFlash`) and skipped when the budget is spent. None under reduced motion. Because the panel still flashes, R6.6 and design.md 179 keep their shared-budget wording with only the rename. R12.5 changes from "fade only, no flash" to "no cell flash; only the number changes", since the fades are gone.
- Code names (RFE-006 OQ 1): visible text only. `#fallen`, `src/client/fallen/`, `FALLEN_*` and the other identifiers stay; the spec, visible text, comments and docs say "Whacked!". design.md 189 records this. RFE-006 OQ 3 (drop the "!" in code) no longer applies.
- Count display (RFE-005 OQ 10): exactly 3 zero-padded digits, `000` to `999`, wrapping to `000` (answered before this review).

Taken as recommended:
- RFE-005 OQ 1: the matrix replaces the single face. OQ 2: Confirmed hits stays and does not roll over. OQ 6: the legend stays lower left. OQ 7: a destruction with no face index adds to Confirmed hits only. OQ 8: cell counts keep counting with Halloween mode off and start at 0 when the board starts. OQ 9: merged together with RFE-006.
- RFE-006 OQ 2: the title sits centered at the top of the panel, above the grid, in the same font as the counts, not a heading and not a live region. OQ 4: merged together with RFE-005. OQ 5: reword `CHANGELOG.md:28` and add a new entry for the rename (later uuid). OQ 6: history under `docs/judge/`, `docs/execution/` and merged RFEs keeps "The Fallen". OQ 7: the user story is replaced by RFE-005's wording.

Corrections found in review: RFE-006 §2 calls tasks.md line 117 "Phase 5j"; it is in Phase 5k. RFE-005's R12.1 said "no other text except the Confirmed hits count", which left out the cell counts; the merged text says "the title, the cell counts and the Confirmed hits count". RFE-005's R12.6 said "smaller than today's"; the merged text gives the sizes.

tasks.md 111 and 112 are unchecked: the code still has the single-face panel. Code, tests and docs are for a later uuid.

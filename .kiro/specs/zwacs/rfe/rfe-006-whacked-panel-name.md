<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# RFE-006: Rename The Fallen panel to "Whacked!" and show that title

status: merged with RFE-005 into requirements.md, design.md and tasks.md (2026-11-30); code comments, visible text, tests and docs still to do; see section 9

## 1. Finding

Regression issue **RI-10** (`.kiro/specs/zwacs/rfe/regression-issues.md`). The human's decision, recorded in `docs/execution/packet-lead-48dc088e.md` ("Human answers recorded for this uuid"): rename the panel from "The Fallen" to "Whacked!" and show "Whacked!" as the panel's visible title. This is the human's naming choice. The human checked that "The Fallen" is not a trademark, so no trademark rule applies.

Today the panel has no visible title. It shows a face and the Confirmed hits count only (R12.1; `src/client/index.html:553-559`). The name "The Fallen" appears only in the spec, in code comments, identifiers and element ids, in test names, and in the docs. "Confirmed hits" and every behavior of the panel stay as they are.

Uses were found with `git grep -n -i fallen -- .kiro/specs src tests '*.md'`. Matches under `docs/execution/` and `docs/judge/` (27 lines) are history and are not listed (open question 6).

## 2. Current spec text

| File | Location | Current text (exact) |
|---|---|---|
| requirements.md | R6.6 (line 90) | ``6. WHERE the level is 2 or 1 and has been shown for at least `ALERT_HOLD_MS` (2000), THE SYSTEM SHALL pulse the HUD: 1 pulse per second at level 2 and 1.5 per second at level 1, never above 2 per second. Pulses SHALL be counted together with The Fallen panel's flashes so the total stays within 3 flashes per second (R12.4), and SHALL NOT hide the focus outline. The pulse SHALL stop after the level has been above 2 for `ALERT_HOLD_MS`. The hold and the pulse run on the wall clock, not replay time.`` |
| requirements.md | R8.29 (line 130) | `29. THE SYSTEM SHALL place the title and its (i) button at the top center of the board, with the source label and replay clock directly below the title, and the instructions popover at the bottom center. All of them SHALL sit below the drawer in stacking order and clear of the HUD (top left), the mute and settings buttons (top right) and The Fallen panel and legend (lower left, R12.6). At any width, the title SHALL NOT overlap the HUD or the top-right buttons, and at any width where The Fallen panel or legend is shown, the popover SHALL NOT overlap them.` |
| requirements.md | R12 heading (line 166) | `### R12. The Fallen panel` |
| requirements.md | R12.1 (line 169) | `1. WHERE Halloween mode is on (R9.7), THE SYSTEM SHALL show a translucent panel in the lower-left corner of the map. The panel SHALL show the face image of a destroyed zombie, and SHALL show no other text except the Confirmed hits count (R12.7). The face SHALL be the one the zombie was launched with (R4.5), and the panel SHALL NOT receive the domain name.` |
| design.md | Threat Level HUD (line 179) | `- The pulse is a CSS animation, off under reduced motion (R6.7). A shared flash budget with The Fallen panel keeps the screen within 3 flashes per second (R12.4).` |
| design.md | Threat Level HUD (line 181) | `- The hold, the pulse and The Fallen panel run on the wall clock, not replay time (R6.6, R12.2).` |
| design.md | Section heading (line 188) | `## The Fallen panel` |
| design.md | The Fallen panel (line 189) | ``- One DOM element, lower left, `pointer-events: none`, below the HUD and drawer, hidden on small screens. It holds two stacked face layers (for the crossfade) and the Confirmed hits count (R12.1, R12.6, R12.9).`` |
| tasks.md | Phase 5j (line 111) | `- [x] The Fallen panel: lower left, queue, delay after explosion, flash, crossfade between faces, fade out when empty, reduced-motion fade only, hidden on small screens, clear of HUD and drawer (R12.1-R12.6, R12.9)` |
| tasks.md | Phase 5j (line 117) | ``- [x] Title `ZWACS · Threat Level Dashboard` and (i) button at the top center, source label and replay clock moved below it; instructions popover at the bottom center with the R8.26 text; Tab reach, Enter and Space open, Esc and a second activation close and return focus, outside click closes without moving focus and a map click still fires; normal cursor over title and popover; one of drawer, dialog and popover open at a time; no animation and no blinking; clear of HUD, top-right buttons, The Fallen panel and drawer (R5.6, R8.21, R8.26-R8.30)`` |

R12.2 to R12.9 (lines 170-177) and design.md lines 190-192 say "the panel" and do not name it, so they keep their text. The R12 user story (line 167, "a brief memorial of each zombie that dies") does not name the panel; see open question 7.

Also matched, not contract: `.kiro/specs/zwacs/rfe/rfe-001-faces-round-robin.md:25`, `rfe-002-title-and-instructions.md:45, 82`, `rfe-003-threat-level.md:34, 137, 185, 186`. These are merged RFEs and stay as history (open question 6).

## 3. Proposed text

**requirements.md R6.6 (line 90)**: replace "The Fallen panel's flashes" with "the Whacked! panel's flashes". Rest unchanged.

**requirements.md R8.29 (line 130)**: replace "The Fallen panel and legend (lower left, R12.6)" with "the Whacked! panel and legend (lower left, R12.6)", and "where The Fallen panel or legend is shown" with "where the Whacked! panel or legend is shown". Rest unchanged.

**requirements.md R12 heading (line 166)**, replace with:
> ### R12. The Whacked! panel

**requirements.md R12.1 (line 169)**, replace with:
> 1. WHERE Halloween mode is on (R9.7), THE SYSTEM SHALL show a translucent panel, the Whacked! panel, in the lower-left corner of the map, with the visible title "Whacked!". The panel SHALL show the face image of a destroyed zombie, and SHALL show no other text except the title and the Confirmed hits count (R12.7). The face SHALL be the one the zombie was launched with (R4.5), and the panel SHALL NOT receive the domain name.

**design.md line 179**: replace "The Fallen panel" with "the Whacked! panel". Rest unchanged.

**design.md line 181**: replace "The Fallen panel" with "the Whacked! panel". Rest unchanged.

**design.md line 188**, replace with:
> ## The Whacked! panel

**design.md line 189**, replace with:
> - One DOM element, lower left, `pointer-events: none`, below the HUD and drawer, hidden on small screens. It holds the title "Whacked!" at the top [OQ 2], two stacked face layers (for the crossfade) and the Confirmed hits count (R12.1, R12.6, R12.9). The title is static text: it does not flash, fade or change, and adds nothing to the flash budget (R12.4).

**tasks.md line 111**: replace "The Fallen panel:" with "The Whacked! panel:". Stays checked, since the behavior it lists is built. Then add a new line after it:
> - [ ] Rename The Fallen panel to the Whacked! panel and show the title "Whacked!" on it; Confirmed hits and every behavior unchanged (R12.1)

**tasks.md line 117**: replace "The Fallen panel and drawer" with "the Whacked! panel and drawer". Rest unchanged.

"Confirmed hits" and every behavior in R12 stay as they are.

## 4. Spec files to update (contract)

| File | Line or section |
|---|---|
| `.kiro/specs/zwacs/requirements.md` | R6.6 (line 90) |
| `.kiro/specs/zwacs/requirements.md` | R8.29 (line 130) |
| `.kiro/specs/zwacs/requirements.md` | R12 heading (line 166) |
| `.kiro/specs/zwacs/requirements.md` | R12.1 (line 169) |
| `.kiro/specs/zwacs/design.md` | Threat Level HUD (lines 179, 181) |
| `.kiro/specs/zwacs/design.md` | Section heading and first line (lines 188-189) |
| `.kiro/specs/zwacs/tasks.md` | Phase 5j (line 111, plus one new line after it) |
| `.kiro/specs/zwacs/tasks.md` | Phase 5j (line 117) |

## 5. Steering to update (not contract)

None. `git grep -n -i fallen -- .kiro/steering` returns nothing.

## 6. Other files affected (for a later uuid, not changed now)

| Path | Line | What |
|---|---|---|
| `src/client/index.html` | 207, 345 | Comments name The Fallen panel. |
| `src/client/index.html` | 222, 231, 234, 240, 247, 282, 287, 553, 554 | `#fallen` and `#fallen-faces` ids and selectors (OQ 1). The title element is new markup inside `#fallen` (OQ 2). |
| `src/client/main.ts` | 39-41, 83, 89-90, 98, 226, 374-378 | Imports from `./fallen/`, `FallenPanel`, `createFallenPanel`, `fallen` variable, comments. |
| `src/client/fallen/panel.ts` | 9-16, 33-38, 44, 60, 84-89, 109 | `FallenPanel`, `createFallenPanel`, `createFallen`, `stepFallen`, `fallenView`, `clearFallen`, `FallenLayer`, comments. |
| `src/client/fallen/timing.ts` | 10-15, 18-32, 33-62, 77-85, 132-199 | `FALLEN_*` constants, `FallenEntry`, `FallenFade`, `FallenState`, `FallenLayer`, `FallenView`, the functions above, comments. |
| `src/client/fallen/legend.ts` | 7 | Comment. |
| `src/client/tuning.ts` | 35-50 | `FALLEN_QUEUE_CAP`, `FALLEN_MAX_LAG_MS`, `FALLEN_MIN_SPACING_MS`, `FALLEN_HOLD_MS`, `FALLEN_FLASH_PEAK`, `FALLEN_FLASH_MS` and their comments. |
| `src/client/status/flashBudget.ts` | 13 | Comment. |
| `src/client/settings/info.ts` | 66 | Comment. |
| `src/client/board/types.ts` | 57 | Comment. |
| `README.md` | 144 | "Confirmed hits count in The Fallen panel." |
| `RELEASE_NOTES.md` | 19 | "The Fallen panel with Confirmed hits". Not in the packet's list; found by the grep. |
| `CHANGELOG.md` | 28 | "apart from Confirmed hits in The Fallen panel." (OQ 5) |
| `docs/runbook.md` | 98, 99, 103 | Panel name in three bullets. |
| `docs/demo-script.md` | 31 | "faces in The Fallen panel with Confirmed hits". |
| `docs/kiro-write-up.md` | 97, 102, 104 | Panel name; line 102 quotes design.md line 179 and changes with it. |
| `docs/architecture.md` | none | The grep finds no "Fallen" in this file. It names the `src/client/fallen/` folder only if OQ 1 renames it; to confirm in that uuid. |

## 7. Open questions for the human

1. **Rename code identifiers, element ids and the `src/client/fallen/` folder too, or only visible text, spec and comments?** RFE-003 renamed identifiers along with the text. Recommended: rename them too (`src/client/whacked/`, `#whacked`, `createWhackedPanel`, `WHACKED_*`), in the same later uuid, so code and spec use one name.
2. **Where does the "Whacked!" title sit in the panel, and at what size?** Today the panel shows only the face and "Confirmed hits" (`#fallen p`, 11px bold monospace, `src/client/index.html:247-251`). Recommended: centered at the top of the panel, above the face, in the same font as the count, so the 96px panel width holds it and the R8.29 popover clearance is unchanged in width. It is plain readable text, not a live region, and not a heading element.
3. **Do code identifiers drop the "!"?** It is not valid in identifiers, ids or folder names. Recommended: yes, `whacked` / `Whacked` / `WHACKED` in code; "Whacked!" with the "!" in visible text, spec and docs.
4. **Does RFE-005's text use the new name?** Recommended: yes. Apply both RFEs in one spec edit, so the merged text reads "the Whacked! panel". If RFE-005 is merged, its title sits above the face matrix instead of the single face.
5. **Are old CHANGELOG entries reworded?** RFE-003 reworded old entries for the Threat Level rename. Recommended: reword `CHANGELOG.md:28` too, so a reader does not meet a name the app no longer shows, and add a new entry for the rename.
6. **History.** Recommended: Judge findings (`docs/judge/`), merged RFEs (RFE-001 to RFE-004) and execution packets (`docs/execution/`) keep "The Fallen" as written.
7. **User story wording.** R12's user story says "a brief memorial of each zombie that dies". Recommended: leave it, since the packet keeps every behavior and the story does not name the panel. The human may prefer wording that matches "Whacked!".

## 8. Tests affected

- `tests/client/fallen/timing.test.ts:36, 52, 155`: describe names "The Fallen panel constants", "The Fallen panel timing", "The Fallen panel properties". Identifiers `createFallen`, `stepFallen`, `fallenView`, `clearFallen`, `FallenState`, `FALLEN_*` (lines 8-32 and throughout) change only under OQ 1.
- `tests/client/board/halloween.test.ts:34-38, 121, 153-192`: describe name "Halloween mode and The Fallen panel change no statistic"; imports and variables change under OQ 1.
- `tests/client/fallen/legend.test.ts:15-16, 158-160`: test name "gives The Fallen panel a 0.3 background"; the `#fallen` selectors change under OQ 1.
- `tests/client/settings/info.test.ts:193`: test name "where The Fallen panel or legend is shown".
- New test, later uuid: the panel shows the text "Whacked!" and it is not a live region (R12.1).
- No assertion of behavior changes. The `tests/client/fallen/` folder moves only under OQ 1.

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

<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# RFE-003: Rename "DEFCON" to "Threat Level"

status: merged into requirements.md, design.md, tasks.md and steering structure.md (2026-11-28); code, tests, docs and CHANGELOG still to do

## 1. Finding

Judge ID: none. This is the human's DEFCON rename, raised alongside run 2026-11-27-1041, where the HUD read `DEFCON 1: CRITICAL` (J14). The spec and the UI call the 1-to-5 alert level "DEFCON", a US military term. Official contest rules do not allow trademarked names, so "DEFCON" must be removed (R9.2, R9.8). This RFE replaces the word "DEFCON" with "Threat Level" in the spec. The scale, its direction and its labels stay as they are: 5 is calmest, 1 is most alarmed, with CALM, GUARDED, ALERT, ELEVATED and CRITICAL from R6.5. The HUD text becomes, for example, `Threat Level 1: CRITICAL`. The scale is not inverted. Thresholds (`tuning.ts`), the rolling window, the hold, the pulse and the border cue do not change. R6.5 is the only UI contract for the level's wording. No other requirement fixes on-screen text for the level, so R6.5 is the only line where user-visible text changes. Every other edit renames the concept.

## 2. Current spec text

Every line in the three spec files that contains "DEFCON" or `defcon`, found by a case-insensitive search.

| File | Location | Current text (exact) |
|---|---|---|
| requirements.md | Glossary (line 17) | `- **DEFCON**: a 1-5 status level derived from the recent block rate.` |
| requirements.md | R2.8 (line 41) | `8. WHERE the events carry a replay speed (R2.7), THE SYSTEM SHALL run the status window (R6.1) on replay time: each event SHALL be recorded at its own original timestamp, and "now" for the window SHALL be the timestamp of the latest event received, not the wall clock. In live mode and in the synthetic generator, the status window SHALL keep using the wall clock, unchanged. Speed, the idle-gap cap and looping SHALL NOT change the block rate or DEFCON after any given event (R2.4, R2.9, R2.12, R6.1).` |
| requirements.md | R6 heading (line 84) | `### R6. DEFCON and stats` |
| requirements.md | R6.1 (line 85) | `1. THE SYSTEM SHALL compute a DEFCON level from the block rate over a rolling window.` |
| requirements.md | R6.3 (line 87) | `3. A higher block rate SHALL never produce a calmer DEFCON level.` |
| requirements.md | R6.4 (line 88) | `4. THE SYSTEM SHALL show a compact, small-text HUD in a screen corner at all times, with DEFCON and the Pi-hole totals.` |
| requirements.md | R6.5 (line 89) | `5. THE SYSTEM SHALL show the DEFCON level in the HUD with a text label ("DEFCON 5: CALM", "DEFCON 4: GUARDED", "DEFCON 3: ALERT", "DEFCON 2: ELEVATED", "DEFCON 1: CRITICAL"). Levels 2 and 1 SHALL also have a border or shape cue, not color alone (R8.3).` |
| requirements.md | R12.8 (line 168) | `8. THE SYSTEM SHALL keep the panel and the count from changing any Pi-hole statistic, the game score or DEFCON.` |
| requirements.md | H2 (line 173) | `- H2. WHERE the AtomS3 screen is used, it SHALL show DEFCON and zombie count.` |
| design.md | Components, 8 (line 24) | `8. **Status engine** - rolling window, DEFCON, totals.` |
| design.md | Components, 11 (line 27) | `11. **Compact HUD** - small corner overlay showing DEFCON and Pi-hole totals, always visible.` |
| design.md | Data model (line 35) | `` - `Status { windowSeconds, blockRate, defcon, totals }` `` |
| design.md | Testing strategy (line 85) | `- **Status engine**: DEFCON never gets calmer as block rate rises; totals equal blocked + allowed.` |
| design.md | Defense behavior (line 114) | `- Two separate counters: Pi-hole stats (queries, blocked, allowed) and the game score (zombies shot before auto-detonation). The game score never feeds the status engine or DEFCON.` |
| design.md | Replay speed (line 154) | `` - Dataset format: each event holds `offsetMs`, `status` and `domain`. Today the build script keeps only blocked queries whose domain is on the origin allow-list and drops everything else, so a replay would be 100% blocked, DEFCON would sit at 1, and there would be no allowed arcs or pumpkin buckets. The script now keeps every event except local-name and IP lookups, sets `status` from the capture, keeps the real domain only for blocked domains on the allow-list, and gives every other kept event a numbered placeholder under `.invalid` drawn from a small fixed set (for example 100 names per kind), so fallback arcs spread over the 8 fallback points instead of one. The result keeps the capture's real timing and block rate and publishes no allowed domain (R2.13). `` |
| design.md | The Fallen panel (line 182) | `- Confirmed hits: a counter incremented on the destruction event, independent of the status engine, DEFCON and game score (R12.7, R12.8).` |
| tasks.md | Phase 4 (line 32) | `- [x] Status engine: rolling window, DEFCON + property-based tests (R6)` |
| tasks.md | Phase 5b (line 56) | `- [x] Set DEFCON thresholds from the real block-rate range (R6.1)` |
| tasks.md | Phase 5d (line 63) | `- [x] Full-screen map; compact corner HUD (small text) always showing DEFCON and totals; insight panel becomes a right-side drawer that overlays the map, opened and closed by a button or a key (Esc closes); clicking a zombie only fires a missile and does not open the drawer; no animation under reduced motion (R4.1, R6.4, R7.4, R8.5)` |
| tasks.md | Phase 5g (line 88) | `- [x] Property-based tests: for any speed, order and original timestamps are unchanged; the block rate and DEFCON after each event equal those at 1x; live and synthetic behavior is unchanged; the wait equals min(gap, maxGap) / speed; looped passes never move time backward; the start offset skips exactly the earlier events (R2.4, R2.8-R2.12)` |
| tasks.md | Phase 5i (line 102) | `- [x] HUD label "DEFCON n: LABEL" and a non-color cue at levels 2 and 1 (R6.5)` |
| tasks.md | Phase 5j (line 112) | `- [x] Property-based test: Halloween mode and the panel never change Pi-hole totals, game score or DEFCON (R5.5, R6.2, R12.8)` |
| tasks.md | Optional stretch (line 125) | `- [ ] AtomS3 HUD screen: DEFCON and zombie count (H2)` |

Packet lines checked that contain no "DEFCON" and need no change: R2.4 (line 37), R6.6 (line 91), R6.7 (line 92) and R12.7 (line 167). R6.6 and R6.7 say "the level", and R12.7 says "the Pi-hole totals and the game score". They stay as they are.

## 3. Proposed text

**requirements.md Glossary (line 17)**:
> - **Threat Level**: a 1-5 status level derived from the recent block rate. 5 is the calmest, 1 the most alarmed.

**requirements.md R2.8 (line 41)**: replace the last sentence only:
> Speed, the idle-gap cap and looping SHALL NOT change the block rate or Threat Level after any given event (R2.4, R2.9, R2.12, R6.1).

**requirements.md R6 heading (line 84)**:
> ### R6. Threat Level and stats

**requirements.md R6.1 (line 85)**:
> 1. THE SYSTEM SHALL compute a Threat Level from the block rate over a rolling window.

**requirements.md R6.3 (line 87)**:
> 3. A higher block rate SHALL never produce a calmer Threat Level.

**requirements.md R6.4 (line 88)**:
> 4. THE SYSTEM SHALL show a compact, small-text HUD in a screen corner at all times, with the Threat Level and the Pi-hole totals.

**requirements.md R6.5 (line 89)**:
> 5. THE SYSTEM SHALL show the Threat Level in the HUD with a text label ("Threat Level 5: CALM", "Threat Level 4: GUARDED", "Threat Level 3: ALERT", "Threat Level 2: ELEVATED", "Threat Level 1: CRITICAL"). Levels 2 and 1 SHALL also have a border or shape cue, not color alone (R8.3).

**requirements.md R12.8 (line 168)**:
> 8. THE SYSTEM SHALL keep the panel and the count from changing any Pi-hole statistic, the game score or the Threat Level.

**requirements.md H2 (line 173)**:
> - H2. WHERE the AtomS3 screen is used, it SHALL show the Threat Level and zombie count.

**design.md line 24**:
> 8. **Status engine** - rolling window, Threat Level, totals.

**design.md line 27**:
> 11. **Compact HUD** - small corner overlay showing the Threat Level and Pi-hole totals, always visible.

**design.md line 35** (identifiers are renamed too, open question 1):
> - `Status { windowSeconds, blockRate, threatLevel, totals }`

**design.md line 85**:
> - **Status engine**: the Threat Level never gets calmer as block rate rises; totals equal blocked + allowed.

**design.md line 114**: replace the last sentence:
> The game score never feeds the status engine or the Threat Level.

**design.md line 154**: replace "DEFCON would sit at 1" with "the Threat Level would sit at 1". The rest of the line is unchanged.

**design.md line 182**:
> - Confirmed hits: a counter incremented on the destruction event, independent of the status engine, the Threat Level and game score (R12.7, R12.8).

**tasks.md line 32**:
> - [x] Status engine: rolling window, Threat Level + property-based tests (R6)

**tasks.md line 56**:
> - [x] Set Threat Level thresholds from the real block-rate range (R6.1)

**tasks.md line 63**: replace "always showing DEFCON and totals" with "always showing the Threat Level and totals". The rest of the line is unchanged.

**tasks.md line 88**: replace "the block rate and DEFCON after each event" with "the block rate and Threat Level after each event". The rest of the line is unchanged.

**tasks.md line 102** (edited in place, still checked, open question 4):
> - [x] HUD label "Threat Level n: LABEL" and a non-color cue at levels 2 and 1 (R6.5)

**tasks.md line 112**: replace "game score or DEFCON" with "game score or Threat Level".

**tasks.md line 125**:
> - [ ] AtomS3 HUD screen: Threat Level and zombie count (H2)

**design.md line 166** (open question 5):
> ## Threat Level HUD

**tasks.md line 101** (open question 5):
> ## Phase 5i: Threat Level

## 4. Spec files to update (contract)

| File | Line or section |
|---|---|
| `.kiro/specs/zwacs/requirements.md` | Glossary (line 17) |
| `.kiro/specs/zwacs/requirements.md` | R2.8 (line 41) |
| `.kiro/specs/zwacs/requirements.md` | R6 heading (line 84) |
| `.kiro/specs/zwacs/requirements.md` | R6.1 (line 85) |
| `.kiro/specs/zwacs/requirements.md` | R6.3 (line 87) |
| `.kiro/specs/zwacs/requirements.md` | R6.4 (line 88) |
| `.kiro/specs/zwacs/requirements.md` | R6.5 (line 89) |
| `.kiro/specs/zwacs/requirements.md` | R12.8 (line 168) |
| `.kiro/specs/zwacs/requirements.md` | H2 (line 173) |
| `.kiro/specs/zwacs/design.md` | Components 8 (line 24) |
| `.kiro/specs/zwacs/design.md` | Components 11 (line 27) |
| `.kiro/specs/zwacs/design.md` | Data model (line 35) |
| `.kiro/specs/zwacs/design.md` | Testing strategy, status engine (line 85) |
| `.kiro/specs/zwacs/design.md` | Defense behavior (line 114) |
| `.kiro/specs/zwacs/design.md` | Replay speed, dataset format (line 154) |
| `.kiro/specs/zwacs/design.md` | The Fallen panel, Confirmed hits (line 182) |
| `.kiro/specs/zwacs/design.md` | Heading "Alert level HUD" (line 166) |
| `.kiro/specs/zwacs/tasks.md` | Phase 4 (line 32) |
| `.kiro/specs/zwacs/tasks.md` | Phase 5b (line 56) |
| `.kiro/specs/zwacs/tasks.md` | Phase 5d (line 63) |
| `.kiro/specs/zwacs/tasks.md` | Phase 5g (line 88) |
| `.kiro/specs/zwacs/tasks.md` | Phase 5i heading (line 101) |
| `.kiro/specs/zwacs/tasks.md` | Phase 5i (line 102) |
| `.kiro/specs/zwacs/tasks.md` | Phase 5j (line 112) |
| `.kiro/specs/zwacs/tasks.md` | Optional stretch (line 125) |

## 5. Steering to update (not contract)

| File | Current text (exact) | Proposed |
|---|---|---|
| `.kiro/steering/structure.md` (line 27) | `│       ├── status/        # Status engine + DEFCON` | `│       ├── status/        # Status engine + Threat Level` |

## 6. Other files affected (for later uuids, not changed now)

Found by a case-insensitive search for `defcon` outside `.kiro/`, `docs/execution/`, `docs/judge/`, `docs/handoff/`, `data/`, `dist/` and `node_modules/`.

User-visible text (changes under either answer to open question 1):

| Path | Lines | What |
|---|---|---|
| `src/client/status/alert.ts` | 32-35 | `defconLabel` returns `"DEFCON " + level + ": " + ...`. Becomes `"Threat Level " + level + ": " + ...`. |
| `src/client/status/alert.ts` | 121 | Announcement drops the `"Alert level "` prefix and reads "Threat Level 2: ELEVATED" (open question 2). |
| `src/client/status/status.ts` | 104 | Canvas status line `"DEFCON " + snap.defcon + "  (block rate ...)"`. |
| `src/client/index.html` | 442 | HUD initial text `DEFCON 5: CALM`. |
| `README.md` | 111 | "Totals, block rate and DEFCON use the original event times". |
| `docs/getting-started.md` | 150, 162 | "Totals, the block rate and DEFCON ..."; "totals and DEFCON stay the same". |
| `docs/runbook.md` | 57, 85, 93, 118, 127 | Replay line note, gap note, "DEFCON label and pulse", "DEFCON moves off 1", check step 6. |
| `docs/architecture.md` | 56, 62 | Status component row; "Shooting never changes the totals or DEFCON." |
| `MANPAGES.md` | 54 | `REPLAY_SPEED` description. |
| `CHANGELOG.md` | 18 | Past entry "Corner HUD ... shows the DEFCON level": reword without the term. Add a new entry noting the alert-level term was renamed to Threat Level because official rules do not allow trademarked names. The note itself does not use the old term (open question 3). |

Comments and identifiers (both change; open question 1 is answered: no "DEFCON" or `defcon` stays anywhere):

| Path | Lines | What |
|---|---|---|
| `src/client/status/status.ts` | 7, 11, 17-21, 30, 45, 56-59, 77, 90, 110 | `Defcon` type, `DEFCON_FLOORS`, `defcon` field, `defconFor`, comments. |
| `src/client/status/alert.ts` | 13, 25, 33, 37, 42, 53, 66, 75, 105, 116 | `Defcon` type, `DEFCON_NAMES`, `defconLabel`. |
| `src/client/status/hud.ts` | 6, 9, 13, 27 | `defconLabel(snap.defcon)` and the doc comment. |
| `src/client/status/clock.ts` | 13 | Comment. |
| `src/client/status/replayClock.ts` | 13 | Comment. |
| `src/client/tuning.ts` | 11-18, 30, 32 | `DEFCON_1_FLOOR` to `DEFCON_4_FLOOR` and comments. |
| `src/client/main.ts` | 281 | `snap.defcon`. |
| `src/client/board/board.ts` | 69 | Comment "Current DEFCON and Pi-hole totals". |
| `src/client/fallen/legend.ts` | 9 | Comment. |
| `src/client/fallen/timing.ts` | 29 | Comment. |

Tests:

| Path | What |
|---|---|
| `tests/client/status/alert.test.ts` | Label strings at lines 37-41, 49-50, 82, 91; announcement strings at 127, 130; identifiers. |
| `tests/client/status/hud.test.ts` | Lines 21 and 29 match on `"DEFCON"`. |
| `tests/client/status/status.test.ts` | `describe("DEFCON"` at line 18; `"DEFCON 5"` at line 110; `defcon` and `defconFor` identifiers. |
| `tests/client/status/clock.test.ts` | `defcon` identifiers and names. |
| `tests/client/board/halloween.test.ts` | One `defcon` mention. |
| `tests/client/board/defense.test.ts` | Two `defcon` mentions. |

## 7. Open questions for the human

1. **Answered by the human:** rename code identifiers too (`Defcon`, `defcon`, `defconFor`, `defconLabel`, `DEFCON_NAMES`, `DEFCON_FLOORS`, `DEFCON_1_FLOOR` to `DEFCON_4_FLOOR`), for example to `ThreatLevel`, `threatLevel`, `threatLevelFor`, `threatLevelLabel`, `THREAT_LEVEL_NAMES`, `THREAT_LEVEL_FLOORS`, `THREAT_LEVEL_1_FLOOR` to `THREAT_LEVEL_4_FLOOR`. design.md line 35 changes. After the rename, a case-insensitive search for `defcon` in the three spec files, the steering files, `src/` and `tests/` returns nothing. Exception: past `CHANGELOG.md` entries (open question 3).
2. The polite announcement today is "Alert level DEFCON n: LABEL" (`alert.ts:121`). After the rename it would read "Alert level Threat Level n: LABEL". Drop the "Alert level " prefix, so it reads "Threat Level n: LABEL"? R6.7 does not fix the announcement text. **Answered:** drop the prefix.
3. `CHANGELOG.md:18` describes a past release. Leave the old entry as written and add a new entry for the rename, or rewrite the old one? **Answered:** official rules do not allow trademarked names, so remove the term from the old entry too, and add a changelog note giving that reason. After this, no file in the repo uses the term, except the RFE and execution history under `.kiro/specs/zwacs/rfe/`, `docs/execution/`, `docs/judge/` and `docs/handoff/`.
4. Should the Phase 5i task line be edited in place (still checked) or should a new unchecked task be added for the rename? **Answered:** edit in place, still checked.
5. design.md "## Alert level HUD" (line 166) and tasks.md "## Phase 5i: Alert level" (line 101) call the same thing "alert level". Rename both headings to "Threat Level HUD" and "Threat Level", so the spec uses one name? **Answered:** yes, rename both.

## 8. Tests affected

- `tests/client/status/alert.test.ts`: every label assertion changes from `DEFCON n: LABEL` to `Threat Level n: LABEL`. The announcement assertions change to `Threat Level n: LABEL`, with no prefix (open question 2).
- `tests/client/status/hud.test.ts`: the `toContain("DEFCON " + ...)` and `not.toContain("DEFCON")` assertions change to "Threat Level".
- `tests/client/status/status.test.ts`: the `"DEFCON 5"` assertion changes; the describe name changes.
- `tests/client/status/clock.test.ts`, `tests/client/board/halloween.test.ts`, `tests/client/board/defense.test.ts`: identifiers and names change (open question 1).
- No property changes. Monotonicity (R6.3), the hold (R6.6, R6.7), the flash budget (R12.4) and replay invariance (R2.8) keep their assertions.

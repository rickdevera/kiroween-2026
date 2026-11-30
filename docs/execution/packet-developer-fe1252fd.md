<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# Developer packet
```yaml
kit: gated-workflow
version: 0.1.74
uuid: fe1252fd-a4f6-4cc0-bcf3-4fa36cf3d8a6
title: Judge run 2026-11-27-1041 remediation, uuid 1. Four RFEs for the spec files
persona: Developer
branch: main
next: Git
depends_on: none
```
## Contract
- .kiro/specs/zwacs/requirements.md, .kiro/specs/zwacs/design.md, .kiro/specs/zwacs/tasks.md (read only)
- .kiro/steering/tech.md, product.md, structure.md, license-header.md (read only)
- Input: docs/judge/findings/summary-2026-11-27-1041.md and the persona files beside it (read only)
## Files (write these four only)
- .kiro/specs/zwacs/rfe/rfe-001-faces-round-robin.md
- .kiro/specs/zwacs/rfe/rfe-002-title-and-instructions.md
- .kiro/specs/zwacs/rfe/rfe-003-threat-level.md
- .kiro/specs/zwacs/rfe/rfe-004-single-replay-mode.md
## Shape of each RFE
Start with the markdown MIT header from `.kiro/steering/license-header.md`:
```
<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
```
Then a title line, a `status: proposed` line, and these sections, in order:
1. Finding: Judge ID and a one-paragraph summary.
2. Current spec text: each affected line quoted, with file and requirement or section.
3. Proposed text: replacement text for each quoted line, and any new line.
4. Spec files to update (contract): file and line or section, one per row.
5. Steering to update (not contract).
6. Other files affected: docs, code, tests, with paths. For later uuids. Not changed now.
7. Open questions for the human.
8. Tests affected.
Find every affected line by searching the three spec files. Quote the text exactly. Do not paraphrase the current text.
## Scope
1. `rfe-001-faces-round-robin.md` (J11)
   - Proposed R4.5 and R4.6: the nth zombie launched gets face n mod the face count, in manifest order. Remove "based on the normalized domain of the blocked query" and "the same face for the same normalized domain every time, across sessions and restarts". R4.7 and R4.8 are unchanged. R12.1 still refers to the launch face; quote it and say whether its "(R4.5)" reference still holds.
   - Spec files: requirements.md R4.5, R4.6; tasks.md Phase 5 (the two face lines naming `selectFace` and "same domain gives same face"); design.md wherever faces or `selectFace` appear.
   - Other files: the code already matches (`src/client/faces/faces.ts` `faceAt`, `src/client/board/queue.ts` `faceSeq`). Tests: `tests/client/faces/faces.test.ts` describe names should cite the amended R4.5 and R4.6.
2. `rfe-002-title-and-instructions.md` (J7)
   - New requirement. Propose where it goes, R4 or R8, and its number.
   - Proposed title: `ZWACS · Threat Level Dashboard (i)`.
   - Proposed (i) text: "Zombies are DNS queries your Pi-hole blocked. Click one to fling candy-corn. Arrows move the crosshair, Space fires. `i` insights, `s` settings, `h` Halloween."
   - Spell out: the normal cursor over the title and (i) (R5.6 now names the HUD and the drawer only, so propose the R5.6 amendment); keyboard reachability and Esc to close; how it fits R8.21 (one of drawer and dialog open at a time); no animation under reduced motion; placement clear of the HUD (top left), the gear and mute buttons (top right), The Fallen panel (R12.6) and the drawer.
   - Spec files: requirements.md (new line, R5.6 amendment), design.md (new section), tasks.md (new item).
   - Other files: `src/client/index.html` (`#board { cursor: none }`, new element), `src/client/main.ts`, a pure module and its test.
3. `rfe-003-threat-level.md` (DEFCON rename)
   - Replace "DEFCON" with "Threat Level". Keep the 5-to-1 scale and the labels CALM, GUARDED, ALERT, ELEVATED, CRITICAL from R6.5, for example "Threat Level 1: CRITICAL". Do not invert the scale. State that no UI contract exists beyond R6.5.
   - Spec files: every DEFCON mention in requirements.md (at least R2.4, R2.8, R6.1, R6.3, R6.5, R6.6, R6.7, R12.7, R12.8), design.md and tasks.md (Phase 4, 5b, 5g, 5i and any other line).
   - Steering (not contract): `.kiro/steering/structure.md` ("Status engine + DEFCON").
   - Other files: README.md, docs/getting-started.md, docs/runbook.md, MANPAGES.md, CHANGELOG.md, src/client/status/*, src/client/tuning.ts, src/client/index.html, src/client/main.ts, src/client/board/board.ts, src/client/fallen/*, src/client/status/replayClock.ts, and their tests. Find them by searching; list each path.
   - Open question: rename the code identifiers too (`defcon`, `DEFCON_1_FLOOR` and so on), or only UI and docs text.
4. `rfe-004-single-replay-mode.md` (remove demo mode)
   - Remove demo mode, the "DEMO MODE" label and the `DEMO_MODE` env var. REPLAY is the only replay label, with speed above 1 (for example "REPLAY 20x"). No other env var is removed.
   - Source rule: `REPLAY_FILE` set, replay that file. Else `PIHOLE_URL` set, live stream from Pi-hole, no label. Else replay `data/demo-dataset.json`, the existing `DEFAULT_DEMO_DATASET_PATH` in `src/server/demo/replay.ts:58`. Include this diagram:
     ```mermaid
     flowchart TD
       A[start] --> B{REPLAY_FILE set?}
       B -- yes --> R1[REPLAY that file]
       B -- no --> C{PIHOLE_URL set?}
       C -- yes --> L[Live stream, no label]
       C -- no --> R2[REPLAY data/demo-dataset.json]
     ```
   - Proposed: when `data/demo-dataset.json` is missing, keep the synthetic generator as the fallback, labelled REPLAY. Open question: keep it, or print one error line and exit.
   - Does not change R2.6, R2.13 or the dataset build script. Says nothing about how the bundled file is produced.
   - Spec files: requirements.md R2.1, R2.2, R2.3, R2.5, R2.7 and any other "demo mode" or "DEMO MODE" wording; design.md "Replay speed" and any demo source section; tasks.md Phase 5g and Phase 6 lines that say "demo mode".
   - Steering (not contract): `.kiro/steering/tech.md` (`DEMO_MODE` row; `REPLAY_FILE` "No default. Nothing is picked automatically"); `.kiro/steering/product.md` ("Demo mode label"); `.kiro/steering/structure.md` ("Demo source" folder note).
   - Other files: src/server/index.ts (DEMO_MODE branch), src/server/stream/eventStream.ts and src/client/board/stream.ts (`StreamMode` `"demo"`), src/client/main.ts, src/client/status/replayClock.ts comments, src/server/demo/source.ts, .env.example, README.md, docs/getting-started.md, docs/runbook.md, MANPAGES.md, and their tests.
## Out of scope
- Do not edit requirements.md, design.md, tasks.md, any steering file, any code, test or doc. The human edits the spec files from the RFEs.
- Do not read, move, change or reference `d.txt`.
- Do not read anything under `data/capture/`. Do not build or write `data/demo-dataset.json`. Do not run any npm script that reads or writes data.
- Do not write "proprietary", "all rights reserved" or "unauthorized copying".
- Do not edit this packet. Leave untracked files you did not create alone.
## Response file
Write `docs/execution/packet-developer-response-fe1252fd.md`.
```
package:
  about: <what was asked, and what now stands, one sentence>
  comments:
    files: <every path written>
  ran:
    - <exact step, in the order you ran it>
  result: <what happened>
  recommendation: <optional>
```
Run `npm run lint` and report it. State that `npm test` was not needed for docs only, or run it and report it. Confirm by `git --no-pager status --short` that no file outside the four RFE paths changed.
End with the stop block.

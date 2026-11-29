<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# RFE-001: Zombie faces are assigned round-robin by launch order

status: merged into requirements.md, design.md and tasks.md (2026-11-28); code already matches; only test names (cite R4.5-R4.7) still to do

## 1. Finding

Judge ID: **J11** (Velso), run 2026-11-27-1041. R4.5 and R4.6 require the same face for the same normalized domain every time, and `tasks.md` Phase 5 marks that done. The code does something else: `src/client/faces/faces.ts:31-39` (`faceAt`) gives the nth zombie launched the nth face in manifest order and wraps around, and its comment says "A domain does not keep a face". `src/client/board/queue.ts:80-81` assigns `o.faceIndex = state.faceSeq` and increments `faceSeq` for each blocked event. This RFE amends the spec to match the round-robin behavior the code already has. R4.7 and R4.8 do not change.

## 2. Current spec text

| File | Location | Current text (exact) |
|---|---|---|
| requirements.md | R4.5 (line 67) | `5. WHEN a zombie launches, THE SYSTEM SHALL display a face selected from the zombie face set based on the normalized domain of the blocked query.` |
| requirements.md | R4.6 (line 68) | `6. THE SYSTEM SHALL select the same face for the same normalized domain every time, across sessions and restarts.` |
| requirements.md | R4.7 (line 69), unchanged | `7. THE SYSTEM SHALL always select a face that exists in the zombie face set.` |
| requirements.md | R4.8 (line 70), unchanged | `8. IF a face image fails to load, THEN THE SYSTEM SHALL fall back to a default face without interrupting the launch.` |
| requirements.md | R12.1 (line 161) | `1. WHERE Halloween mode is on (R9.7), THE SYSTEM SHALL show a translucent panel in the lower-left corner of the map. The panel SHALL show the face image of a destroyed zombie, and SHALL show no other text except the Confirmed hits count (R12.7). The face SHALL be the one the zombie was launched with (R4.5), and the panel SHALL NOT receive the domain name.` |
| design.md | Testing strategy (line 89) | `- **Face selector**: same normalized domain gives the same face; the result is always a manifest entry; output is spread across the set (loose bound, not uniform).` |
| design.md | Zombie faces (line 106) | `- Selector: selectFace(normalizedDomain, faces) hashes the domain with a fixed, seed-free hash (not Math.random, not a runtime-randomized hash) and maps it to an index with modulo.` |
| design.md | Defense behavior (line 112) | `- The detonation point is chosen at launch, at random within a configurable perimeter band along the flight path. Band edges are defined in one place. Face selection stays stable per domain, so this randomness does not change which face a domain gets.` |
| design.md | The Fallen panel (line 180) | `- Input: the board builds a per-frame list of the zombies destroyed in that frame (by user shot, auto-defense missile or perimeter detonation), each with the face it launched with, never the domain. Today the board only compares counters before and after each frame (`score`, `shot`, `detonated`), which do not say which zombie died, so this list is new work (R12.2). The panel shows each zombie's own launch face (R4.5) and does not depend on how faces are chosen.` |
| tasks.md | Phase 5 (line 49) | `- [x] Zombie faces: add manifest and assets, write selectFace, preload and cache, render on launch, add fallback (R4.5–R4.8)` |
| tasks.md | Phase 5 (line 50) | `- [x] Property-based tests for selectFace: same domain gives same face, result is always a manifest entry, and the output is spread across the set (R4.6, R4.7)` |

Also seen, not part of this finding: design.md lines 104-105 say the assets are in `assets/faces/` and the manifest is `faces.json`. The repo uses `data/images/` and `data/zombie-face-manifest.json` (`src/client/faces/faceAssets.ts:6-11`). See open question 3.

## 3. Proposed text

**requirements.md R4.5**, replace with:
> 5. WHEN a zombie launches, THE SYSTEM SHALL display a face from the zombie face set chosen by launch order: the nth zombie drawn on the board (counting from 0) gets face n mod the face count, in manifest order. Blocked events not drawn because of the cap and sampling (R4.4) do not advance the count.

**requirements.md R4.6**, replace with:
> 6. THE SYSTEM SHALL assign every face in the set once, in manifest order, before any face repeats. The face SHALL NOT depend on the domain, and the count starts again at 0 when the board starts. A face that fails to load is still assigned; only its drawing falls back (R4.8).

R4.7 and R4.8: unchanged.

**requirements.md R12.1**: no change. Its "(R4.5)" reference still holds. Amended R4.5 still defines the face a zombie launched with, and R12.1 only requires the panel to show that same face. R12.1 does not depend on how the face was chosen.

**design.md line 89**, replace with:
> - **Face selector**: the nth drawn zombie gets face n mod the face count; every face is assigned once before any repeats, in manifest order; the result is always a manifest entry.

**design.md lines 104-105** (open question 3, fixed in the same edit), replace with:
> - Assets: transparent PNGs in `data/images/`, all normalized to the same canvas size and anchor point.
> - Manifest: `data/zombie-face-manifest.json` lists each face by id and file. Code reads the manifest and never hardcodes filenames.

**design.md line 106**, replace with:
> - Selector: `faceAt(index, faces)` returns `faces[index mod faces.length]`, where `index` is the board's launch counter for blocked zombies (`faceSeq`). No hash and no randomness. A domain does not keep a face.

**design.md line 112**, replace the last sentence. New line:
> - The detonation point is chosen at launch, at random within a configurable perimeter band along the flight path. Band edges are defined in one place. Faces follow launch order (R4.5), so this randomness does not change which face a zombie gets.

**design.md line 180**: no change. "does not depend on how faces are chosen" stays true.

**tasks.md line 49**, replace with:
> - [x] Zombie faces: add manifest and assets, write faceAt (launch order), preload and cache, render on launch, add fallback (R4.5–R4.8)

**tasks.md line 50**, replace with:
> - [x] Property-based tests for faceAt: every face is assigned once in manifest order before any repeats, and the result is always a manifest entry (R4.5, R4.6, R4.7)

## 4. Spec files to update (contract)

| File | Line or section |
|---|---|
| `.kiro/specs/zwacs/requirements.md` | R4.5 (line 67) |
| `.kiro/specs/zwacs/requirements.md` | R4.6 (line 68) |
| `.kiro/specs/zwacs/design.md` | Testing strategy, "Face selector" (line 89) |
| `.kiro/specs/zwacs/design.md` | Zombie faces, "Assets" and "Manifest" (lines 104-105) |
| `.kiro/specs/zwacs/design.md` | Zombie faces, "Selector" (line 106) |
| `.kiro/specs/zwacs/design.md` | Defense behavior, detonation point line (line 112) |
| `.kiro/specs/zwacs/tasks.md` | Phase 5, zombie faces (line 49) |
| `.kiro/specs/zwacs/tasks.md` | Phase 5, property-based tests for selectFace (line 50) |

## 5. Steering to update (not contract)

None. No steering file mentions faces or `selectFace`.

## 6. Other files affected (for later uuids, not changed now)

| Path | What |
|---|---|
| `src/client/faces/faces.ts:31-39` | Already matches the proposed text (`faceAt`). Optional: cite R4.5 and R4.6 in the doc comment. |
| `src/client/board/queue.ts:53, 80-81` | Already matches (`faceSeq`). No change. |
| `src/client/board/types.ts:57, 109` | Cites R4.5 for the launch face. Still correct. |
| `tests/client/faces/faces.test.ts:43` | `describe("faceAt (face cycling)"` should cite the amended requirements, for example `describe("faceAt (R4.5, R4.6)"`. |
| `tests/client/faces/faces.test.ts:60` | `it("always returns an entry of the manifest"` could cite R4.7. |
| `docs/architecture.md:60` | Already says "Zombies take the faces in manifest order, then start again from the first." No change. |

## 7. Open questions for the human

1. Should the launch counter count only zombies drawn on the board, or every blocked event including those skipped by the cap and sampling (R4.4)? Today `faceSeq` increments in `spawn` (`src/client/board/queue.ts:67-83`), so only drawn zombies count. Recommended and now in the proposed text: only drawn zombies ("the nth zombie drawn on the board"), which matches today's code and the `faces.ts:31` comment.
2. Does the count restart when Halloween mode or the page is reloaded? The proposed R4.6 says it restarts at 0 when the board starts, which matches today's code (`faceSeq: 0` in `queue.ts:53`). Recommended: keep it.
3. design.md lines 104-105 name `assets/faces/` and `faces.json`, which do not exist. Fix them in the same edit to `data/images/` and `data/zombie-face-manifest.json`, or leave them for a separate RFE? Recommended and now in the proposed text: fix them in the same edit, since they are in the same section.

## 8. Tests affected

- `tests/client/faces/faces.test.ts`: the `faceAt` block (lines 43-69) already asserts the proposed behavior ("visits every face before repeating, in manifest order", "always returns an entry of the manifest", empty manifest). Only the describe and it names change, to cite R4.5, R4.6 and R4.7.
- No test asserts "same domain gives same face" today, so no test is removed.

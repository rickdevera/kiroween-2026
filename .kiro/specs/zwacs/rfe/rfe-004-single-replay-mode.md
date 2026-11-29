<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# RFE-004: One replay mode, no demo mode

status: merged into requirements.md, design.md, tasks.md and steering tech.md, product.md, structure.md (2026-11-28); code, tests, .env.example and docs still to do

## 1. Finding

Judge ID: none. This is the human's demo-mode removal, raised alongside run 2026-11-27-1041. J9 found that `docs/architecture.md` and `README.md` describe demo mode differently. Today there are two labels for recorded data: "DEMO MODE" for the bundled dataset and the synthetic generator, and "REPLAY" for a capture file. Both replay recorded events through the same `ReplaySource`, with the same speed, gap cap, start offset and looping. Demo mode is chosen by `DEMO_MODE=true` or an empty `PIHOLE_URL` (`src/server/index.ts:32, 79`). This RFE removes demo mode, the "DEMO MODE" label and the `DEMO_MODE` env var. REPLAY becomes the only label for recorded data, with the speed beside it above 1 (for example "REPLAY 20x"). Live has no label. No other env var is removed. R2.6, R2.13 and the dataset build script do not change, and this RFE says nothing about how the bundled file is produced.

Source rule at startup:

1. `REPLAY_FILE` set: replay that file.
2. Else `PIHOLE_URL` set: live stream from Pi-hole, no label.
3. Else: replay `data/demo-dataset.json`, the existing `DEFAULT_DEMO_DATASET_PATH` in `src/server/demo/replay.ts:58`.

```mermaid
flowchart TD
  A[start] --> B{REPLAY_FILE set?}
  B -- yes --> R1[REPLAY that file]
  B -- no --> C{PIHOLE_URL set?}
  C -- yes --> L[Live stream, no label]
  C -- no --> R2[REPLAY data/demo-dataset.json]
```

Proposed: when `data/demo-dataset.json` is missing or unreadable, keep the synthetic generator as the fallback, labelled REPLAY. It carries no speed, so the client keeps the wall clock for it (R2.7, R2.8). Open question 1 asks whether to keep it, or print one error line and exit.

Behavior that stays: an unreadable `REPLAY_FILE` prints an error and exits (`src/server/index.ts:59-70`). A set `PIHOLE_URL` never falls back to a replay. Today, when the startup auth check fails, whether the Pi-hole is unreachable or the password is wrong or empty, the server prints `Pi-hole auth failed` and exits (`src/server/index.ts:110-115`). R1.3 (status message, keep running) holds only after a successful start. This RFE does not change that. It is an existing gap against R1.3 and belongs in its own finding. Removing `DEMO_MODE` makes it easier to hit, because `PIHOLE_URL` alone now picks live.

No escape hatch: with `PIHOLE_URL` set, the only way to replay the bundled dataset is to unset `PIHOLE_URL`. `REPLAY_FILE=data/demo-dataset.json` does not work: `REPLAY_FILE` is read as a capture file (`loadReplayEvents`, `src/server/demo/replay.ts:32`), and the dataset has another format, read by `loadDatasetEvents` (`replay.ts:102`). See open question 5.

## 2. Current spec text

Every line in the three spec files that says "demo mode", "DEMO MODE" or describes the demo source, found by a case-insensitive search for `demo`.

| File | Location | Current text (exact) |
|---|---|---|
| requirements.md | Glossary (line 18) | `- **Demo mode**: replayed recorded data, no Pi-hole needed.` |
| requirements.md | R2 heading (line 31) | `### R2. Demo mode` |
| requirements.md | R2.1 (line 34) | `1. WHEN no Pi-hole is configured, THE SYSTEM SHALL start in demo mode and replay the bundled sanitized dataset. The synthetic generator SHALL be used only if the bundled dataset is missing.` |
| requirements.md | R2.2 (line 35) | `2. THE SYSTEM SHALL label demo mode visibly.` |
| requirements.md | R2.3 (line 36) | `3. THE SYSTEM SHALL be fully usable and testable in demo mode through a public URL.` |
| requirements.md | R2.5 (line 38) | `5. WHERE a capture file is supplied, THE SYSTEM SHALL replay it in the same event shape as live, in timestamp order and with original timestamps, and SHALL label the board visibly as a replay.` |
| requirements.md | R2.6 (line 39), unchanged | `6. THE SYSTEM SHALL NOT bundle or commit raw capture files; they stay local and gitignored. The public demo SHALL use only the sanitized dataset.` |
| requirements.md | R2.7 (line 40) | `7. WHEN the source is a replay, whether the bundled dataset in demo mode or a capture file, THE SYSTEM SHALL send the speed with each event, alongside the existing mode, and SHALL omit it for live and for the synthetic generator. WHERE the speed is above 1, THE SYSTEM SHALL show it next to the mode label (for example "REPLAY 20x" or "DEMO MODE 20x").` |
| requirements.md | R10.2 (line 140), unchanged | `2. THE SYSTEM SHALL be deployable as a public demo and runnable locally against a real Pi-hole.` |
| requirements.md | R11.8 (line 152), unchanged | `8. THE SYSTEM SHALL keep simulator traffic out of the sanitized demo dataset (R2).` |
| design.md | Overview (line 7) | `A small web app with a thin backend that talks to Pi-hole. The browser renders the big board. The backend hides the Pi-hole password, normalizes queries, and serves demo data when no Pi-hole is set up.` |
| design.md | Overview diagram (line 11), unchanged | `Recorded demo data -----^                                  ^` |
| design.md | Components, 5 (line 21) | `5. **Demo source** - replays the bundled sanitized dataset in the same event shape as the live source (R2.1); the synthetic generator is only the fallback if the dataset is missing. A sibling **replay source** with the same interface replays a locally supplied capture file (path from an explicit env var, no default) in timestamp order at the original gaps. Raw captures stay local and gitignored.` |
| design.md | Decisions table (line 45), unchanged | `` | Hosting demo | Static site with bundled demo data | Free and simple; real Pi-hole mode runs locally | `` |
| design.md | Testing strategy (line 91) | `Manual/visual checks: burst performance, reduced-motion, keyboard-only play, demo mode on the public URL.` |
| design.md | Replay speed (line 153) | `` - `src/server/index.ts` reads `REPLAY_SPEED`, `REPLAY_MAX_GAP_MS` and `REPLAY_START_MS`. With `REPLAY_FILE`, it uses the file. In demo mode, it loads `data/demo-dataset.json`. Both replay with `loop` true (R2.12). The synthetic `DemoSource` is the fallback only if the dataset is missing (R2.1). Today demo mode uses only the synthetic source and nothing loads the dataset. `` |
| design.md | Replay speed (line 156) | `` - Each event's payload keeps `mode` ("live", "demo" or "replay") and gains `speed` only when the source is a replay. The synthetic fallback is also tagged "demo" and has no `speed`, so the client picks its clock from whether `speed` is present, not from `mode`. The label shows the speed beside "DEMO MODE" or "REPLAY" when it is above 1 (R2.7, R2.8). `` |
| design.md | Replay speed (line 158) | `` - After the script change, rebuild `data/demo-dataset.json` from the 4+ day capture with `scripts/build-demo-dataset.ts`. The file is committed to the repo so a clone runs in demo mode without a capture. Raw capture stays local and gitignored (R2.6). Report the file size. `` |
| tasks.md | Phase 1 (line 15), unchanged | `- [x] Demo data: generate synthetic recorded queries (R2)` |
| tasks.md | Phase 1 (line 16), unchanged | `- [x] Demo source with the same event shape as live` |
| tasks.md | Phase 5b (line 59), unchanged | ``- [x] Replay mode: load a capture file from `data/capture/` through a replay source with the same interface as the demo source, in timestamp order at original gaps, labeled as a replay (R2.5, R2.6)`` |
| tasks.md | Phase 5g (line 83) | `- [x] Demo mode replays the bundled sanitized dataset at the env speed; the synthetic generator is the fallback only (R2.1)` |
| tasks.md | Phase 5g (line 86) | `` - [x] Event payload carries `speed` only for replay sources; the client shows it beside the DEMO MODE or REPLAY label when above 1, and picks the status clock from whether `speed` is present (R2.7, R2.8) `` |
| tasks.md | Phase 6 (line 116) | `- [ ] Deploy public demo (demo mode) (R2.3, R10.2)` |

Lines marked unchanged use "demo" for the public demo deploy, the dataset or a completed history item, not for the mode. They stay as they are.

## 3. Proposed text

**requirements.md Glossary (line 18)**, replace with:
> - **Replay**: recorded events played back on the board, from a capture file, the bundled sanitized dataset or the synthetic fallback. No Pi-hole needed.

**requirements.md R2 heading (line 31)**:
> ### R2. Replay

**requirements.md R2.1 (line 34)**:
> 1. THE SYSTEM SHALL pick its source once at startup. WHERE `REPLAY_FILE` is set, THE SYSTEM SHALL replay that file (R2.5). Otherwise, WHERE `PIHOLE_URL` is set, THE SYSTEM SHALL stream live queries from Pi-hole (R1). Otherwise, THE SYSTEM SHALL replay the bundled sanitized dataset `data/demo-dataset.json`. The synthetic generator SHALL be used only if the bundled dataset is missing or cannot be read.

**requirements.md R2.2 (line 35)**:
> 2. WHEN the source is a replay (a capture file, the bundled dataset or the synthetic generator), THE SYSTEM SHALL label the board visibly "REPLAY". In live mode THE SYSTEM SHALL show no source label.

**requirements.md R2.3 (line 36)**:
> 3. THE SYSTEM SHALL be fully usable and testable with no Pi-hole configured, through a public URL.

**requirements.md R2.5 (line 38)**:
> 5. WHERE a capture file is supplied, THE SYSTEM SHALL replay it in the same event shape as live, in timestamp order and with original timestamps, labelled as a replay (R2.2).

**requirements.md R2.7 (line 40)**:
> 7. WHEN the source is a replay of a file, whether the bundled dataset or a capture file, THE SYSTEM SHALL send the speed with each event, alongside the existing mode, and SHALL omit it for live and for the synthetic generator. WHERE the speed is above 1, THE SYSTEM SHALL show it next to the label (for example "REPLAY 20x").

R2.6, R2.8 to R2.13, R10.2 and R11.8: unchanged. R2.8 already says the synthetic generator keeps the wall clock, which still holds because it carries no speed.

**design.md line 7**: replace "serves demo data when no Pi-hole is set up" with "replays the bundled dataset when no Pi-hole and no capture file are set". The rest of the line is unchanged.

**design.md line 21**:
> 5. **Replay sources** - one `ReplaySource` replays recorded events in the same event shape as the live source, in timestamp order at the original gaps: a local capture file when `REPLAY_FILE` is set, otherwise the bundled sanitized dataset when `PIHOLE_URL` is not set (R2.1). The synthetic generator is the fallback only if the dataset is missing or cannot be read. All three are labelled REPLAY (R2.2). Raw captures stay local and gitignored.

**design.md line 91**: replace "demo mode on the public URL" with "replay of the bundled dataset on the public URL".

**design.md line 153**:
> - `src/server/index.ts` reads `REPLAY_SPEED`, `REPLAY_MAX_GAP_MS` and `REPLAY_START_MS`. With `REPLAY_FILE`, it replays the file. Else with `PIHOLE_URL`, it streams live. Else it replays `data/demo-dataset.json` (`DEFAULT_DEMO_DATASET_PATH`). Both replays run with `loop` true (R2.12). The synthetic `DemoSource` is the fallback only if the dataset is missing or cannot be read (R2.1). There is no `DEMO_MODE` variable.

**design.md line 156**:
> - Each event's payload keeps `mode` ("live" or "replay") and gains `speed` only when the source replays a file. The synthetic fallback is also tagged "replay" and has no `speed`, so the client picks its clock from whether `speed` is present, not from `mode`. The label shows the speed beside "REPLAY" when it is above 1 (R2.7, R2.8).

**design.md line 158**: replace "so a clone runs in demo mode without a capture" with "so a clone with no Pi-hole and no capture replays it". The rest of the line is unchanged.

**tasks.md line 83**: this item is done, and its behavior stays except for the label. Proposed: leave it checked and add a new unchecked item in Phase 5g:
> - [ ] Remove demo mode and `DEMO_MODE`: source rule `REPLAY_FILE`, else `PIHOLE_URL` live, else the bundled dataset; REPLAY is the only replay label, synthetic fallback included; mode values "live" and "replay" only (R2.1, R2.2, R2.5, R2.7)

**tasks.md line 86**: replace "beside the DEMO MODE or REPLAY label" with "beside the REPLAY label".

**tasks.md line 116**:
> - [ ] Deploy public demo (bundled dataset replay, no Pi-hole) (R2.3, R10.2)

## 4. Spec files to update (contract)

| File | Line or section |
|---|---|
| `.kiro/specs/zwacs/requirements.md` | Glossary, "Demo mode" (line 18) |
| `.kiro/specs/zwacs/requirements.md` | R2 heading (line 31) |
| `.kiro/specs/zwacs/requirements.md` | R2.1 (line 34) |
| `.kiro/specs/zwacs/requirements.md` | R2.2 (line 35) |
| `.kiro/specs/zwacs/requirements.md` | R2.3 (line 36) |
| `.kiro/specs/zwacs/requirements.md` | R2.5 (line 38) |
| `.kiro/specs/zwacs/requirements.md` | R2.7 (line 40) |
| `.kiro/specs/zwacs/design.md` | Overview (line 7) |
| `.kiro/specs/zwacs/design.md` | Components 5, "Demo source" (line 21) |
| `.kiro/specs/zwacs/design.md` | Testing strategy, manual checks (line 91) |
| `.kiro/specs/zwacs/design.md` | Replay speed (lines 153, 156, 158) |
| `.kiro/specs/zwacs/tasks.md` | Phase 5g, new item after line 83 |
| `.kiro/specs/zwacs/tasks.md` | Phase 5g (line 86) |
| `.kiro/specs/zwacs/tasks.md` | Phase 6, deploy (line 116) |

## 5. Steering to update (not contract)

| File | Current text (exact) | Proposed |
|---|---|---|
| `.kiro/steering/tech.md` (line 51) | `` | `DEMO_MODE` | Set to `true` to force demo source regardless of Pi-hole config | `` | Remove the row. |
| `.kiro/steering/tech.md` (line 53) | `` | `REPLAY_FILE` | Path to a local capture file to replay. No default. Nothing is picked automatically | `` | `` | `REPLAY_FILE` | Path to a local capture file to replay. Wins over `PIHOLE_URL`. No default. When it and `PIHOLE_URL` are both unset, the bundled `data/demo-dataset.json` is replayed (R2.1) | `` |
| `.kiro/steering/product.md` (line 24) | `## Demo mode label` | `## Replay label` |
| `.kiro/steering/product.md` (line 26) | `When the app is running on bundled synthetic data (R2.2), it MUST display a visible label — e.g. "DEMO MODE" — so no viewer mistakes the display for live data. This label must appear prominently on the board, not buried in a settings panel.` | `When the app is replaying recorded or synthetic data (R2.2), it MUST display a visible REPLAY label so no viewer mistakes the display for live data. This label must appear prominently on the board, not buried in a settings panel.` |
| `.kiro/steering/structure.md` (line 20) | `│   │   ├── demo/          # Demo source (synthetic event replay)` | `│   │   ├── demo/          # Replay source, bundled dataset, synthetic fallback` |

## 6. Other files affected (for later uuids, not changed now)

| Path | Lines | What |
|---|---|---|
| `src/server/index.ts` | 16, 18, 32, 79-102 | Remove `DEMO_MODE`; the branch becomes `!PIHOLE_URL`; tag dataset and synthetic replays `"replay"`; change the `Starting in DEMO MODE` log line. |
| `src/server/stream/eventStream.ts` | 18, 33-34, 64 | `StreamMode` drops `"demo"`; comments. |
| `src/client/board/stream.ts` | 12, 25, 60-68 | `StreamMode` and `MODES` drop `"demo"`; `modeLabel` drops `DEMO MODE`. |
| `src/client/main.ts` | 342 | Comment "DEMO MODE or ...". |
| `src/client/status/replayClock.ts` | 8 | Comment "below the DEMO MODE / REPLAY label". |
| `src/server/demo/source.ts` | 14, 133-134 | `isDemoMode` flag and comments citing the DEMO MODE label. This file has uncommitted changes in the working tree that this RFE did not make. |
| `src/server/demo/replay.ts` | 13, 58, 62 | `DEFAULT_DEMO_DATASET_PATH` stays. `DATASET_CLIENT = "demo"` is a client value, not a mode; see open question 3. |
| `src/server/capture/sanitize.ts` | 33 | Comment "so demo mode can". |
| `scripts/replay-start.ts` | 27, 140 | Uses `DEFAULT_DEMO_DATASET_PATH`. No behavior change. |
| `.env.example` | 2, 7-8, 14 | Remove `DEMO_MODE` and its comment; update the `REPLAY_FILE` comment "overrides Pi-hole and demo"; comment out `PIHOLE_URL=http://pi.hole` (open question 2). |
| `README.md` | 20, 56, 73-93, 105, 109-118, 131-133 | "Run (demo mode)" section, `DEMO_MODE` rows and examples, `DEMO MODE 20x`. |
| `docs/getting-started.md` | 17, 68, 71-106, 138-142, 182-185, 260-274, 300, 314 | Mode table, source rule, Way 1, examples, env table. This file has uncommitted changes in the working tree that this RFE did not make. |
| `docs/runbook.md` | 31-45, 72, 89-90, 113-122 | Mode table, commands with `DEMO_MODE`, label checks. Untracked today. |
| `docs/architecture.md` | 23, 28, 104, 106 | Source rule, label sentence, env rows. Also the J9 mismatch. |
| `MANPAGES.md` | 34, 37, 47, 49, 62, 72-84, 295-298 | Source rule, env rows, examples. |
| `CHANGELOG.md` | 60 | Past entry "demo mode never writes a capture file". New entry for the removal. |

## 7. Open questions for the human

1. When `data/demo-dataset.json` is missing or unreadable: keep the synthetic generator as the fallback, labelled REPLAY (proposed), or print one error line and exit? **Answered:** keep the synthetic fallback, labelled REPLAY.
2. `.env.example:2` sets `PIHOLE_URL=http://pi.hole`. Today `DEMO_MODE=false` there and README tells the user to flip it. After this change, `cp .env.example .env` would start live mode against `http://pi.hole`. Should `.env.example` leave `PIHOLE_URL` commented out or blank, so a fresh clone replays the bundled dataset? **Answered:** yes, comment it out. `npm run dev:server` loads `.env` (`--env-file-if-exists=.env`), so with the line active a fresh `cp .env.example .env` starts live, fails the auth check and exits (see §1).
3. Rename `DATASET_CLIENT = "demo"` (`src/server/demo/replay.ts:62`), the `src/server/demo/` folder, `DemoSource` and `DEFAULT_DEMO_DATASET_PATH`, or keep those names? The proposed spec text keeps the file name `data/demo-dataset.json` and does not require code renames. **Answered:** keep the code names; they describe the data, not a mode.
4. Should the server log tag `[demo]` (`src/server/index.ts:87-101`) become `[replay]`, to match the label? **Answered:** yes, and change the `Starting in DEMO MODE` line with it.
5. With `PIHOLE_URL` set, should there be a way to replay the bundled dataset without editing `.env` (see §1)? Option a: no; the docs say "unset `PIHOLE_URL`". Option b: `REPLAY_FILE` also accepts the dataset format. **Answered:** a. To replay the bundled data with `PIHOLE_URL` in `.env`, run `PIHOLE_URL= npm run dev:server` or comment the line out. README, getting-started and runbook say so.

## 8. Tests affected

| Path | What |
|---|---|
| `tests/client/board/stream.test.ts` | Lines 17-23 parse `mode: "demo"`; lines 73-81 assert `DEMO MODE` and `DEMO MODE 20x`. These become REPLAY cases, and `"demo"` becomes an unknown mode. |
| `tests/server/stream/eventStream.test.ts` | Lines 168, 219, 240-246, 270, 310 use mode `"demo"`. |
| `tests/server/stream/speedPayload.test.ts` | Lines 62, 96-114 use `withMode("demo", ...)`. The synthetic fallback case becomes `"replay"` with no speed. |
| `tests/server/demo/source.test.ts` | Lines 98-103, "isDemoMode flag", depend on open question 3. |
| `tests/server/demo/replaySpeed.test.ts` | Uses `DEFAULT_DEMO_DATASET_PATH`; unchanged. |
| New | A pure source-selection function (env in, source kind out) with tests for the three branches and the fallback. `src/server/index.ts` has no test for source selection today. |

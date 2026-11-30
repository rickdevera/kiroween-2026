<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# Developer response (3a)
```yaml
kit: gated-workflow
version: 0.1.74
uuid: 99311ce6-294f-4afb-a3ac-447b7d08ff63
packet: docs/execution/packet-developer-3a-99311ce6.md
persona: Developer
```

```
package:
  about: Packet 3a asked for the RFE-003 rename in src/ and tests/ (visible text, then identifiers and comments). The HUD, its accessible name, the polite announcement and the index.html initial text now read "Threat Level n: LABEL" with no "Alert level " prefix, and no DEFCON or defcon is left in src/ or tests/.
  comments:
    files:
      - src/client/status/alert.ts
      - src/client/status/hud.ts
      - src/client/status/status.ts
      - src/client/status/clock.ts
      - src/client/status/replayClock.ts
      - src/client/tuning.ts
      - src/client/index.html
      - src/client/main.ts
      - src/client/board/board.ts
      - src/client/fallen/legend.ts
      - src/client/fallen/timing.ts
      - tests/client/status/alert.test.ts
      - tests/client/status/hud.test.ts
      - tests/client/status/status.test.ts
      - tests/client/status/clock.test.ts
      - tests/client/board/defense.test.ts
      - tests/client/board/halloween.test.ts
      - docs/execution/packet-developer-3a-response-99311ce6.md
    tasks: none
    notes:
      - The visible-text changes are in alert.ts:32-34 (threatLevelLabel), alert.ts:117 (announce drops the "Alert level " prefix), status.ts:103-108 (canvas statusLines first line, which boardLines still slices off) and index.html:441.
      - Renames, as RFE-003 answer 1 specifies: Defcon -> ThreatLevel, defcon -> threatLevel (the StatusSnapshot field), defconFor -> threatLevelFor, defconLabel -> threatLevelLabel, DEFCON_NAMES -> THREAT_LEVEL_NAMES, DEFCON_FLOORS -> THREAT_LEVEL_FLOORS, DEFCON_1_FLOOR..DEFCON_4_FLOOR -> THREAT_LEVEL_1_FLOOR..THREAT_LEVEL_4_FLOOR. Comments and test names that said DEFCON now say Threat Level.
      - Two comments said "Alert level HUD" / "Alert level" for the same concept (alert.ts:15, tuning.ts:27, main.ts:273). I renamed them to "Threat Level" to match the design.md heading "Threat Level HUD". Identifiers such as ALERT_HOLD_MS, updateAlert, alertCue and #alert-status are not DEFCON names and were left unchanged.
      - Threshold values (0.1, 0.2, 0.3, 0.5), level logic, ALERT_HOLD_MS and the pulse rates are unchanged. git diff on tuning.ts shows only renamed names and comments.
      - New tests in tests/client/status/hud.test.ts: the accessible name starts with "Threat Level 5: CALM. ", and the index.html #hud button text is exactly "Threat Level 5: CALM".
      - Prettier reflowed four edited files (main.ts, alert.ts, status.ts, clock.test.ts) because the longer names changed line lengths. Before the edit, all four were Prettier-clean at HEAD.
  ran:
    - Read docs/persona/packet-session-generic.md, docs/persona/packet-persona-developer.md, docs/execution/packet-developer-3a-99311ce6.md, .kiro/specs/zwacs/rfe/rfe-003-threat-level.md, and the Threat Level / R2.8 / R6 / R12 lines in requirements.md and design.md
    - git grep -n -i defcon -- src tests (baseline: hits in 16 files)
    - Edited the visible-text expectations in alert.test.ts, hud.test.ts and status.test.ts; added the accessible-name and index.html HUD tests to hud.test.ts
    - npx vitest run tests/client/status (9 failed, as expected; each was a DEFCON vs Threat Level text mismatch, including "Alert level DEFCON 2: ELEVATED" vs "Threat Level 2: ELEVATED")
    - Changed the text in alert.ts, status.ts and index.html
    - npx vitest run tests/client/status (46 passed)
    - Renamed identifiers with perl word-boundary substitutions over the git grep file list, then DEFCON -> Threat Level in comments and test names
    - Renamed the "Alert level" comments in alert.ts, main.ts and tuning.ts
    - npx prettier --check on the changed files at HEAD (clean) and in the working tree (4 needed reformatting); npx prettier --write on those 4; npx prettier --check on all changed files (clean)
    - git diff -U0 src/client/tuning.ts src/client/status/alert.ts (only names and comments changed; no values changed)
    - npm test
    - npm run lint
    - npm run build
    - git grep -n -i defcon -- src tests
    - Not run: a browser check of the HUD (visible text, pulse, border cue, screen-reader announcement). Not run: npm run dev or any server.
  result: npm test passed 485 of 485 tests in 51 files. npm run lint exited 0 with no output. npm run build (tsc plus vite build) exited 0. git grep -n -i defcon -- src tests returned nothing (exit 1). dist/ is gitignored and the build did not change it in git status.
  recommendation: Before approving, do a short browser check in replay mode. Confirm the HUD reads "Threat Level 5: CALM" at load, then a "Threat Level n: LABEL" value, and that a level change is announced once with no "Alert level" prefix. README.md, docs/*.md, MANPAGES.md and CHANGELOG.md still say DEFCON (RFE-003 section 6). They belong to Technical Writer after close.
```

```
blocked: none
outcome: continue
desired outcome: Lead launches the next persona. This session is finished. You stay in the Lead session.
```

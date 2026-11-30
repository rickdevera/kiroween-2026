<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# Lead packet
```yaml
kit: gated-workflow
version: 0.1.74
uuid: 99311ce6-294f-4afb-a3ac-447b7d08ff63
title: Judge run 2026-11-27-1041 remediation, uuid 3. Apply RFE-001 to RFE-004 and the small board fixes
persona: Lead
branch: main
this_packet: docs/execution/packet-lead-99311ce6.md
create_branch: no
contract:
  - .kiro/specs/zwacs/requirements.md
  - .kiro/specs/zwacs/design.md
  - .kiro/specs/zwacs/tasks.md
input:
  - .kiro/specs/zwacs/rfe/rfe-001-faces-round-robin.md
  - .kiro/specs/zwacs/rfe/rfe-002-title-and-instructions.md
  - .kiro/specs/zwacs/rfe/rfe-003-threat-level.md
  - .kiro/specs/zwacs/rfe/rfe-004-single-replay-mode.md
  - docs/judge/findings/summary-2026-11-27-1041.md (J4, J6, J8, J9, J10)
status: accepted
```
## Findings from the contract and the repo
- The spec edits from the four RFEs are committed (8a943b7). Each RFE's open questions carry the human's answers.
- RFE-001: spec now says faces go by launch order (R4.5-R4.7). `faceAt` and `faceSeq` already match. Only test names change. tasks.md Phase 5 face lines are already checked.
- RFE-003: spec says "Threat Level" (R6.5 labels kept, scale 5 to 1). The human chose to rename code identifiers too (`Defcon`, `defcon`, `defconFor`, `defconLabel`, `DEFCON_NAMES`, `DEFCON_FLOORS`, `DEFCON_1_FLOOR`-`DEFCON_4_FLOOR`) and to drop the "Alert level " prefix from the announcement (`src/client/status/alert.ts:121`). CHANGELOG.md: remove the term from the old entry and add a note giving the reason. tasks.md 5i lines are edited and still checked; no new task line.
- RFE-004: R2.1 source rule: `REPLAY_FILE`, else `PIHOLE_URL` live, else `data/demo-dataset.json`, synthetic fallback when that file is missing or unreadable. R2.2: one label, "REPLAY", synthetic included. R2.7: speed omitted for live and the synthetic generator. Human answers: keep the synthetic fallback; comment out `PIHOLE_URL` in `.env.example`; keep the code names `src/server/demo/`, `DemoSource`, `DEFAULT_DEMO_DATASET_PATH`, `DATASET_CLIENT`; log tag `[replay]`; no new way to force the dataset with `PIHOLE_URL` set. tasks.md Phase 5g has one open line for this.
- RFE-002: R5.6, R8.21 and new R8.26-R8.33 (title, (i) button, instructions popover, attract mode). design.md "Title, instructions and attract mode". tasks.md Phase 5k has three open lines.
- Small fixes, no spec change needed: J4 HUD label `Game score (zombies shot)` (`src/client/status/status.ts:106`) becomes `Your hits`; R6.2 fixes no label text. J6 `src/client/main.ts:299` `stored.autoDefense ?? true` becomes default off per `.kiro/steering/tech.md` Defense mode; R5.3 and R5.4 perimeter detonation are unchanged. J8 `package.json:4` "WarGames-style". J10 no favicon.
- J9 and the docs: `docs/architecture.md`, README.md, `docs/getting-started.md`, `MANPAGES.md`, `CHANGELOG.md` and `docs/runbook.md` describe DEFCON and demo mode. Technical Writer updates them after close. `docs/runbook.md` is untracked today; this uuid's packet-record Git adds it.
- `.kiro/specs/zwacs/requirements.md`, `design.md` and `tasks.md` have no license header. They are the human's files; this uuid does not add one.
- `docs/handoff/handoff-replay-unify.md` (untracked) asks for more than RFE-004 (a replay-window script, a dnsperf bundle). Not on this uuid.
- No `.github/workflows/`. `ci: none`, `deploy: none`.
## Human constraints (carried)
- Do not read, move, change or reference `d.txt`.
- `data/capture/` is off limits. Do not build or write `data/demo-dataset.json`.
- New files carry the MIT SPDX header. Never write "proprietary", "all rights reserved" or "unauthorized copying".
## Scope
- RFE-003 code, RFE-004 code, RFE-002 (Phase 5k) code, RFE-001 test names, J4, J6, J8, J10. Developer checks off the tasks.md lines this uuid lands. No other contract edit.
- After close: Technical Writer docs listed on its packet (includes J9).
- Out of scope: J12 and the uuid 4 docs (RELEASE_NOTES.md, Kiro write-up, CONTRIBUTING.md, demo script), Phase 6, the handoff file, spec-file headers, `packet-index.md` header.
## Crew
| # | Persona | Packet | Why | depends_on |
|---|---------|--------|-----|------------|
| 1 | Developer | docs/execution/packet-developer-3a-99311ce6.md | RFE-003: Threat Level in UI text, announcement and code identifiers; tests | none |
| 2 | Developer | docs/execution/packet-developer-3b-99311ce6.md | RFE-004: one REPLAY mode, DEMO_MODE removed, .env.example; tests; Phase 5g line | Developer (3a) |
| 3 | Developer | docs/execution/packet-developer-3c-99311ce6.md | RFE-002: title, (i) popover, attract mode; tests; Phase 5k lines | Developer (3b) |
| 4 | Developer | docs/execution/packet-developer-3d-99311ce6.md | J4 Your hits, J6 auto-defense off, J8 package.json, J10 favicon, RFE-001 test names | Developer (3c) |
| 5 | Git | docs/execution/packet-git-99311ce6.md | One commit after approve git commit | Developer (3d) |
| 6 | Technical Writer | docs/execution/packet-technical-writer-99311ce6.md | docs: README.md, docs/getting-started.md, docs/runbook.md, MANPAGES.md, CHANGELOG.md, docs/architecture.md | Git |
| 7 | Librarian | docs/execution/packet-librarian-99311ce6.md | Add the uuid to packet-index.md; CHANGELOG.md is named | Technical Writer |
| 8 | Git (packet record) | docs/execution/packet-git-record-99311ce6.md | Commit and push the six docs after close | Librarian |
Human close: 99311ce6-294f-4afb-a3ac-447b7d08ff63

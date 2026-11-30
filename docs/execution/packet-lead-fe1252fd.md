<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# Lead packet
```yaml
kit: gated-workflow
version: 0.1.74
uuid: fe1252fd-a4f6-4cc0-bcf3-4fa36cf3d8a6
title: Judge run 2026-11-27-1041 remediation, uuid 1. Four RFEs for the spec files
persona: Lead
branch: main
this_packet: docs/execution/packet-lead-fe1252fd.md
create_branch: no
contract:
  - .kiro/specs/zwacs/requirements.md
  - .kiro/specs/zwacs/design.md
  - .kiro/specs/zwacs/tasks.md
input:
  - docs/judge/findings/summary-2026-11-27-1041.md
  - docs/judge/findings/judge-2026-11-27-1041.md
  - docs/judge/findings/velso-2026-11-27-1041.md
  - docs/judge/findings/mesters-2026-11-27-1041.md
  - docs/judge/findings/ali-2026-11-27-1041.md
status: accepted
```
## Findings from the contract and the repo
- `.kiro/specs/zwacs/rfe/` exists and is empty.
- J11: R4.5 and R4.6 say a face is chosen from the normalized domain, the same every time. `src/client/faces/faces.ts` `faceAt` and `src/client/board/queue.ts` `faceSeq` cycle faces by launch order. `tests/client/faces/faces.test.ts` tests the cycle. tasks.md Phase 5 marks `selectFace` done, and `selectFace` is not in `src/`.
- J7: no title or how-to-play text on the board. `src/client/index.html` sets `#board { cursor: none }`. R5.6 gives the normal cursor over the HUD and the drawer only. R8.21 allows one of the drawer and the dialog open at a time. R12.6 places The Fallen panel lower left.
- DEFCON: R6.5 sets the five labels "DEFCON 5: CALM" to "DEFCON 1: CRITICAL". No design note, prototype or other UI contract names a threat level. DEFCON also appears in R2.4, R2.8, R6.1, R6.3, R6.6, R6.7, R12.7, R12.8, design.md and tasks.md.
- Demo mode: `src/server/index.ts` picks `REPLAY_FILE`, then demo mode when `DEMO_MODE=true` or `PIHOLE_URL` is empty (replays `DEFAULT_DEMO_DATASET_PATH`, `src/server/demo/replay.ts:58`, synthetic `DemoSource` when that file is missing), then live. `"demo"` is a `StreamMode` value on the server and the client.
- No `.github/workflows/`. `ci: none`, `deploy: none`.
- Pre-existing uncommitted edits not from this uuid: `docs/getting-started.md`, `src/server/demo/source.ts`, `src/server/types.ts`. Untracked files not from this uuid stay as they are.
## Human constraints
- Execute uuid 1 only. After Developer is clean, Lead reports and stops. The human edits the spec files from the RFEs.
- Do not read, move, change or reference `d.txt`.
- `data/capture/` is off limits: no read, replay, sanitize or record.
- Do not build or write `data/demo-dataset.json`.
- New files carry the MIT SPDX header from `.kiro/steering/license-header.md`.
## Scope
- Developer writes four RFE files under `.kiro/specs/zwacs/rfe/`. Docs only.
- Out of scope: every spec, steering, code, test and doc file. uuid 2 (license and metadata), uuid 3 (apply the RFEs), uuid 4 (docs). J12 and J14.
## Crew
| # | Persona | Packet | Why | depends_on |
|---|---------|--------|-----|------------|
| 1 | Developer | docs/execution/packet-developer-fe1252fd.md | Write RFE-001 to RFE-004 under .kiro/specs/zwacs/rfe/ | none |
| 2 | Git | docs/execution/packet-git-fe1252fd.md | Commit the four RFE files after approve git commit | Developer |
| 3 | Technical Writer | docs/execution/packet-technical-writer-fe1252fd.md | docs: none | Git |
| 4 | Librarian | docs/execution/packet-librarian-fe1252fd.md | Add the uuid to packet-index.md | Technical Writer |
| 5 | Git (packet record) | docs/execution/packet-git-record-fe1252fd.md | Packet record after close uuid | Librarian |
Human close: fe1252fd-a4f6-4cc0-bcf3-4fa36cf3d8a6

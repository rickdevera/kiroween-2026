<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# Developer packet (3a)
```yaml
kit: gated-workflow
version: 0.1.74
uuid: 99311ce6-294f-4afb-a3ac-447b7d08ff63
title: Judge run 2026-11-27-1041 remediation, uuid 3. Apply RFE-001 to RFE-004 and the small board fixes
persona: Developer
branch: main
next: Developer (3b)
depends_on: none
```
## Contract
- .kiro/specs/zwacs/requirements.md: R2.8, R6.1, R6.3, R6.5-R6.7, R12.7, R12.8 and every line that says Threat Level
- .kiro/specs/zwacs/design.md: Threat Level HUD, and every line that says Threat Level
- .kiro/specs/zwacs/rfe/rfe-003-threat-level.md: section 7 answers 1 and 2 (rename identifiers; drop the "Alert level " prefix)
- .kiro/steering/tech.md, structure.md, product.md
## Files (expected; add what the work needs and list it)
- src/client/status/*.ts, src/client/tuning.ts, src/client/index.html, src/client/main.ts, src/client/board/board.ts, src/client/fallen/*.ts, src/client/status/replayClock.ts
- the matching tests under tests/client/
## Scope
1. Update test expectations first for the visible text: HUD reads `Threat Level n: LABEL` with the R6.5 labels (CALM, GUARDED, ALERT, ELEVATED, CRITICAL), scale unchanged; the accessible name and the polite announcement read `Threat Level n: LABEL` with no "Alert level " prefix; the `index.html` initial HUD text reads `Threat Level 5: CALM`. See them fail.
2. Change the text in code to pass.
3. Rename the code identifiers per RFE-003 answer 1: `Defcon` -> `ThreatLevel`, `defcon` -> `threatLevel`, `defconFor` -> `threatLevelFor`, `defconLabel` -> `threatLevelLabel`, `DEFCON_NAMES` -> `THREAT_LEVEL_NAMES`, `DEFCON_FLOORS` -> `THREAT_LEVEL_FLOORS`, `DEFCON_1_FLOOR`-`DEFCON_4_FLOOR` -> `THREAT_LEVEL_1_FLOOR`-`THREAT_LEVEL_4_FLOOR`, and any other identifier or comment that says DEFCON in `src/` and `tests/`. Threshold values, level logic and the pulse rates do not change.
4. Check: `git grep -n -i defcon -- src tests` returns nothing.
## Out of scope (every Developer packet on this uuid)
- requirements.md and design.md: no edits. tasks.md: checkboxes only, for the lines named on that packet.
- Docs (README.md, docs/*.md, MANPAGES.md, CHANGELOG.md): Technical Writer, after close.
- `d.txt`; `data/capture/`; writing `data/demo-dataset.json`; `docs/execution/` other than your response file; `docs/handoff/`; untracked files you did not create.
- Do not edit this packet. New files start with the MIT SPDX header. Follow tech.md and structure.md.
## Response file
Write `docs/execution/packet-developer-3a-response-99311ce6.md`.
```
package:
  about: <what was asked, and what now stands, one sentence>
  comments:
    files: <every path written>
    tasks: none
  ran:
    - <exact step, in the order you ran it>
  result: <what happened>
  recommendation: <optional>
```
Run `npm test`, `npm run lint` and `npm run build`, and report each. State what was not run (for example a browser check of the HUD).
End with the stop block.

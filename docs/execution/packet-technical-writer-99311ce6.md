<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# Technical Writer packet
```yaml
kit: gated-workflow
version: 0.1.74
uuid: 99311ce6-294f-4afb-a3ac-447b7d08ff63
title: Judge run 2026-11-27-1041 remediation, uuid 3. Apply RFE-001 to RFE-004 and the small board fixes
persona: Technical Writer
branch: main
next: Librarian
depends_on: Git
docs:
  - README.md
  - docs/getting-started.md
  - docs/runbook.md
  - MANPAGES.md
  - CHANGELOG.md
  - docs/architecture.md
```
## Contract
- .kiro/specs/zwacs/requirements.md (R2.1, R2.2, R2.5, R2.7, R6.5, R8.26-R8.33)
- .kiro/steering/tech.md (Environment variables), product.md (Replay label)
- .kiro/specs/zwacs/rfe/rfe-003-threat-level.md section 7 answer 3; rfe-004-single-replay-mode.md section 7 answers 2 and 5
- docs/execution/packet-developer-3a-response-99311ce6.md through 3d, and docs/execution/packet-git-response-99311ce6.md
## Scope
In the six docs:
- Threat Level: replace every use of the old term with "Threat Level", labels "Threat Level n: LABEL". In CHANGELOG.md, remove the term from the old entry too, and add a new entry for this uuid that says the alert level is now called Threat Level because the hackathon rules bar trademarked names (RFE-003 answer 3). After this, no doc uses the term.
- One replay mode: remove demo mode, `DEMO_MODE` and "DEMO MODE". Describe the source rule (`REPLAY_FILE`, else `PIHOLE_URL` live, else the bundled `data/demo-dataset.json`, synthetic fallback when it is missing), the single REPLAY label, `PIHOLE_URL` commented out in `.env.example`, and how to replay the bundled data with `PIHOLE_URL` in `.env` (`PIHOLE_URL= npm run dev:server`, or comment the line out) (RFE-004 answers 2 and 5). Keep env var tables in line with tech.md.
- `docs/architecture.md` (J9): the source rows and the source diagram match R2.1.
- The title, (i) popover and attract mode, in README.md and `docs/runbook.md` ("What to look at on the board"), as the 3c response describes them.
- The CHANGELOG.md entry for this uuid also lists: auto-defense off by default, the "Your hits" HUD label, the favicon, the package description.
- `docs/runbook.md` regression checklist: replace the old checks with the `regression:` line of `docs/execution/packet-git-99311ce6.md`, as commands and checks.
Keep each file's structure and its MIT SPDX header. No capture dates, domains, client names or addresses. Do not name `d.txt` or `data/capture/` paths as replay examples; say "a capture file you choose". Describe only behavior the responses record. Any other file is out of scope; if one would need a change, stop with a hold.
## Response file
Write `docs/execution/packet-technical-writer-response-99311ce6.md`.
End with the stop block.

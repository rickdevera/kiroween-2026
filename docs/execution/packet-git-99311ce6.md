<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# Git packet
```yaml
kit: gated-workflow
version: 0.1.74
uuid: 99311ce6-294f-4afb-a3ac-447b7d08ff63
title: Judge run 2026-11-27-1041 remediation, uuid 3. Apply RFE-001 to RFE-004 and the small board fixes
persona: Git
branch: main
commit: git
pusher: human
next: Technical Writer
depends_on: Developer (3d)
```
## Files to commit
The union of `package.comments.files` in `docs/execution/packet-developer-3a-response-99311ce6.md`, `...-3b-...`, `...-3c-...` and `...-3d-...`, plus any Human patch response for this uuid, minus anything under `docs/execution/`. That includes `.kiro/specs/zwacs/tasks.md` (checkboxes) and `.env.example`.
Do not commit `d.txt`, `a.txt`, `b.txt`, `c.txt`, `data/`, `docs/execution/`, `docs/handoff/`, `docs/runbook.md`, `docs/judge/`, `.kiro/gates/`, `.playwright-mcp/`, `.vscode/`, or any untracked file no response lists.
## Commit message
```
feat: Threat Level naming, single REPLAY mode, title and instructions with attract mode, auto-defense off by default, Your hits label, favicon (uuid 99311ce6)
```
## Human steps
```yaml
regression: open the four packet-developer-3?-response-99311ce6.md files and compare ran to the contract; npm test, npm run lint, npm run build pass; git grep -i defcon -- src tests returns nothing; git grep -E 'DEMO_MODE|DEMO MODE' -- src tests .env.example returns nothing; with PIHOLE_URL and REPLAY_FILE unset, npm run dev:server plus npm run dev:client shows REPLAY (REPLAY 20x with REPLAY_SPEED=20) and a [replay] startup line; with REPLAY_FILE set to a file you choose, the same REPLAY label; the HUD reads "Threat Level n: LABEL"; the title "ZWACS · Threat Level Dashboard" with (i) sits top center with the label and clock below it; on load the instructions popover shows 10 s, hides 20 s, repeats, ends on a click or key, and comes back after 60 s idle; (i), Enter, Space, Esc and a second click behave per R8.26-R8.27; a map click while the popover is open closes it and fires; drawer, dialog and popover never open together; in a fresh browser profile auto-defense is OFF and zombies still detonate in the perimeter band; the HUD reads "Your hits" beside "Confirmed hits"; the favicon shows with no 404; package.json description has no trademark name
push: git push origin main
ci: none
deploy: none
skip: none
then: after those commands, say close uuid in this session. Lead does not say it.
```
## Response file
Write `docs/execution/packet-git-response-99311ce6.md` with sha, branch, pushed: no, and files committed.
End with the stop block.

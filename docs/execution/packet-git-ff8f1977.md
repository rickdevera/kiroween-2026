<!--
Copyright (c) 2025 Richard Devera. All rights reserved.
This file is part of kiroween-2026, a proprietary software product.
Unauthorized copying, distribution, or modification is strictly prohibited.
-->
# Git packet
```yaml
kit: gated-workflow
version: 0.1.74
uuid: ff8f1977-1d16-4975-90c1-bb502db61f84
title: NORAD Zombie Defense — Phase 3 big board, and tasks.md Phase 0–2 check-off
persona: Git
branch: main
commit: git
pusher: human
next: Technical Writer
depends_on: Developer
```
## Files to commit
From `package.comments.files` in `docs/execution/packet-developer-response-ff8f1977.md`. That list includes `tasks.md` and any added dependency in `package.json` and `package-lock.json`. Commit only paths the response names. Do not commit `.kiro/gates/`, `.vscode/`, the zip files, or `README.md` changes that are not from this uuid.
## Commit message
```
feat: Phase 3 big board — map, zombies, arcs, burst cap; check off Phases 0–2
```
## Human steps
```yaml
regression: open docs/execution/packet-developer-response-ff8f1977.md and compare ran to the contract
push: git push origin main
ci: none
deploy: none
skip: none
then: after those commands, say close uuid in this session. Lead does not say it.
```
## Response file
Write `docs/execution/packet-git-response-ff8f1977.md` with sha, branch, pushed: no, and files committed.
End with the stop block.

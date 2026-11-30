<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# Git packet (packet record)
```yaml
kit: gated-workflow
version: 0.1.74
uuid: 99311ce6-294f-4afb-a3ac-447b7d08ff63
title: Judge run 2026-11-27-1041 remediation, uuid 3. Apply RFE-001 to RFE-004 and the small board fixes
persona: Git
branch: main
commit: git
pusher: git
next: none
depends_on: Librarian
```
## Files to commit
- README.md
- docs/getting-started.md
- docs/runbook.md (untracked today; this commit adds it)
- MANPAGES.md
- CHANGELOG.md
- docs/architecture.md
The packets and `packet-index.md` under `docs/execution/` stay on the machine. Do not add them. Commit no other file.
## Commit message
```
docs: Threat Level naming, single REPLAY mode, title and attract mode, runbook (uuid 99311ce6)
```
## Human steps
```yaml
push: git push origin main
ci: none
deploy: none
skip: none
```
## Response file
Write `docs/execution/packet-git-record-response-99311ce6.md`.
End with the stop block (`next: none` -> `outcome: complete`).

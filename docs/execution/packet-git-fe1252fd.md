<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# Git packet
```yaml
kit: gated-workflow
version: 0.1.74
uuid: fe1252fd-a4f6-4cc0-bcf3-4fa36cf3d8a6
title: Judge run 2026-11-27-1041 remediation, uuid 1. Four RFEs for the spec files
persona: Git
branch: main
commit: git
pusher: human
next: Technical Writer
depends_on: Developer
```
## Files to commit
- .kiro/specs/zwacs/rfe/rfe-001-faces-round-robin.md
- .kiro/specs/zwacs/rfe/rfe-002-title-and-instructions.md
- .kiro/specs/zwacs/rfe/rfe-003-threat-level.md
- .kiro/specs/zwacs/rfe/rfe-004-single-replay-mode.md
Commit no other file. Not `d.txt`, not `data/`, not `docs/execution/`, not `.kiro/gates/`, not the pre-existing edits in `docs/getting-started.md`, `src/server/demo/source.ts` or `src/server/types.ts`.
## Commit message
```
docs: RFE-001 to RFE-004 for the zwacs spec from Judge run 2026-11-27-1041 (uuid fe1252fd)
```
## Human steps
```yaml
regression: read the four RFE files in .kiro/specs/zwacs/rfe/; each quotes the current spec text, gives proposed text, lists the spec files to update, the steering to update, the other files affected and the open questions; each starts with the MIT SPDX header; git status shows no other change from this uuid
push: git push origin main
ci: none
deploy: none
skip: none
then: after those commands, say close uuid in this session. Lead does not say it.
```
## Response file
Write `docs/execution/packet-git-response-fe1252fd.md` with sha, branch, pushed: no, and files committed.
End with the stop block.
## Human patch
Human patch: the human answered `a` in the Lead session on 2026-11-28. Commit the human's spec and steering edits with the four RFE files, in one commit. Add to Files to commit:
- .kiro/specs/zwacs/requirements.md
- .kiro/specs/zwacs/design.md
- .kiro/specs/zwacs/tasks.md
- .kiro/steering/product.md
- .kiro/steering/structure.md
- .kiro/steering/tech.md
Commit message for this patch:
```
docs: RFE-001 to RFE-004 and the spec and steering edits they drive, from Judge run 2026-11-27-1041 (uuid fe1252fd)
```
Every other line of Files to commit still holds: not `d.txt`, not `data/`, not `docs/execution/`, not `.kiro/gates/`, not `docs/getting-started.md`, `src/server/demo/source.ts` or `src/server/types.ts`.

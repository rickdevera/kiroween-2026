<!--
Copyright (c) 2025 Richard Devera. All rights reserved.
This file is part of kiroween-2026, a proprietary software product.
Unauthorized copying, distribution, or modification is strictly prohibited.
-->
# Lead packet
```yaml
kit: gated-workflow
version: 0.1.74
uuid: ff8f1977-1d16-4975-90c1-bb502db61f84
title: NORAD Zombie Defense — Phase 3 big board, and tasks.md Phase 0–2 check-off
repo: kiroween-2026
this_packet: docs/execution/packet-lead-ff8f1977.md
persona: Lead
branch: main
create_branch: no
contract:
  - requirements.md
  - design.md
  - tasks.md
status: accepted
Human close: ff8f1977-1d16-4975-90c1-bb502db61f84
```
## Scope
- Phase 3 in tasks.md: world map and house marker (R4.1), zombie launches and allowed arcs (R4.2, R4.3), burst handling and object cap (R4.4).
- Check the tasks.md boxes that the response files and the repo show done: Phase 0 except "Request Kiro credits"; all of Phase 1; all of Phase 2. Leave "Request Kiro credits" unchecked (no evidence in repo).
- Out of scope: Phase 4 and later, any UI Designer screen lock, deploy.
## Crew
| # | Persona | Packet | Why | depends_on |
|---|---------|--------|-----|------------|
| 1 | Developer | docs/execution/packet-developer-ff8f1977.md | Build Phase 3 board per R4.1–R4.4 and check off the verified Phase 0–2 boxes in tasks.md | none |
| 2 | Git | docs/execution/packet-git-ff8f1977.md | Commit Developer output on main | Developer |
| 3 | Technical Writer | docs/execution/packet-technical-writer-ff8f1977.md | docs: none unless the Developer changes run steps | Git |
| 4 | Librarian | docs/execution/packet-librarian-ff8f1977.md | Record uuid in docs/execution/packet-index.md | Technical Writer |
| 5 | Git (packet record) | docs/execution/packet-git-record-ff8f1977.md | Commit and push all execution packets | Librarian |

<!--
Copyright (c) 2025 Richard Devera. All rights reserved.
This file is part of kiroween-2026, a proprietary software product.
Unauthorized copying, distribution, or modification is strictly prohibited.
-->

# Lead packet

```yaml
kit: gated-workflow
version: 0.1.74
uuid: b7c3f8a2-5e14-4d87-b021-9c6a40d1e835
title: NORAD Zombie Defense — Phase 2 origin mapper
repo: kiroween-2026
this_packet: docs/execution/packet-lead-b7c3f8a2.md
persona: Lead
branch: main
create_branch: no
contract:
  - requirements.md
  - design.md
  - tasks.md
status: accepted
Human close: b7c3f8a2-5e14-4d87-b021-9c6a40d1e835
```

## Crew

| # | Persona | Packet | Why | depends_on |
|---|---------|--------|-----|------------|
| 1 | Developer | docs/execution/packet-developer-b7c3f8a2.md | Build local domain→company→country dataset and origin mapper with unknown fallback; property-based tests for determinism, valid coordinates, and no-throw invariants (R3.1–R3.5) | none |
| 2 | Git | docs/execution/packet-git-b7c3f8a2.md | Commit Developer output on main | Developer |
| 3 | Technical Writer | docs/execution/packet-technical-writer-b7c3f8a2.md | Update README if any install or run steps change with the new dataset build step | Git |
| 4 | Librarian | docs/execution/packet-librarian-b7c3f8a2.md | Record uuid in docs/execution/packet-index.md | Technical Writer |
| 5 | Git (packet record) | docs/execution/packet-git-record-b7c3f8a2.md | Commit and push all execution packets to the repo | Librarian |

## Git packet

```yaml
commit: git
pusher: human
branch: main
human steps:
  regression: open docs/execution/packet-developer-response-b7c3f8a2.md and compare ran to the contract
  push: git push origin main
  ci: none
  deploy: none
  skip: none
  then: after those commands, say close uuid in this session. Lead does not say it.
```

<!--
Copyright (c) 2025 Richard Devera. All rights reserved.
This file is part of kiroween-2026, a proprietary software product.
Unauthorized copying, distribution, or modification is strictly prohibited.
-->

# Execution packet — Research

```yaml
kit: gated-workflow
version: 0.1.74
uuid: 4f2e1d9a-7c83-4b56-ae91-0d5f68c3e720
title: Resolve DECISION items for NORAD Zombie Defense
repo: kiroween-2026
this_packet: docs/execution/packet-research-4f2e1d9a.md
persona: Research
next: Developer
depends_on: none
contract:
  - requirements.md
  - design.md
  - tasks.md
```

## Task

Write `docs/execution/findings-4f2e1d9a.md`.

Investigate and produce a recommendation for each open DECISION item in `design.md`:

1. **Stack** — TypeScript (Vite + canvas/SVG) with a thin Node backend vs Python backend + web frontend. Evaluate: single-language consistency, Pi-hole v6 API client availability, local-only privacy constraint (R1.5, R3), hackathon timeline.

2. **Origin mapping source** — local tracker-ownership dataset (domain → company → country) vs upstream IP geolocation. Evaluate: privacy (queried domains must not leave the device — R1.5, R3.5), completeness, latency, offline capability, complexity of the local dataset to build.

3. **Map rendering** — Canvas + simple projection vs D3 geo. Evaluate: performance under burst of events (R4.4), implementation complexity, visual polish needed for the WarGames big-board look (R9).

4. **Defense mode** — manual only, auto only, or both with toggle. Evaluate: fun factor (R5), wall-display use case (R5.4), implementation complexity.

For each item, name the recommended option and the two-sentence reason. The findings file is not implement scope. End with the stop block.

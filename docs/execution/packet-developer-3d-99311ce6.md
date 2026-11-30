<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# Developer packet (3d)
```yaml
kit: gated-workflow
version: 0.1.74
uuid: 99311ce6-294f-4afb-a3ac-447b7d08ff63
title: Judge run 2026-11-27-1041 remediation, uuid 3. Apply RFE-001 to RFE-004 and the small board fixes
persona: Developer
branch: main
next: Git
depends_on: Developer (3c)
```
## Contract
- .kiro/specs/zwacs/requirements.md: R4.5-R4.7, R5.3, R5.4, R6.2, R9.1, R9.2, R12.7
- .kiro/specs/zwacs/rfe/rfe-001-faces-round-robin.md: section 8 (tests affected)
- .kiro/steering/tech.md (Defense mode: auto-defense toggle, default off), product.md (no trademark names in public copy)
- Input: docs/judge/findings/summary-2026-11-27-1041.md J4, J6, J8, J10
## Files (expected; add what the work needs and list it)
- tests/client/faces/faces.test.ts (describe and it names only)
- src/client/status/status.ts, tests/client/status/hud.test.ts, tests/client/status/status.test.ts
- src/client/main.ts, src/client/board/board.ts (comment), a module under src/client/settings/ for the default, and its test
- package.json (description only)
- a favicon SVG where Vite serves it, src/client/index.html
## Scope
Tests first where a step has code; see them fail.
1. RFE-001: rename the `faces.test.ts` describe and it names so they cite R4.5-R4.7 and launch order. No assertion or code changes.
2. J4: the HUD line `Game score (zombies shot) <n>` in `src/client/status/status.ts` becomes `Your hits <n>`. Update `hud.test.ts` and `status.test.ts` first. "Confirmed hits" (R12.7), score logic and every statistic stay the same.
3. J6: a pure function in `src/client/settings/` returns the initial auto-defense toggle state: the stored value when present, else `false`. Test undefined, true and false. Wire it into `main.ts` in place of `stored.autoDefense ?? true`, and set the board to match the toggle on start in both states. Fix the `board.ts` "Default on" comment. R5.3 and R5.4 perimeter detonation do not change: zombies still detonate in the band with auto-defense off.
4. J8: `package.json` description becomes `Pi-hole companion: blocked DNS queries as a command-center big board.` No other change to package.json.
5. J10: an original SVG favicon, a simple green-phosphor zombie head or house on a dark background, under 2 KB, no third-party art (R9.1, R9.2), starting with the `<!-- -->` SPDX header. Put it where Vite serves it (check `vite.config.ts` root and publicDir) and link it with `<link rel="icon" type="image/svg+xml" href="...">` in `src/client/index.html`. Confirm `npm run build` copies it into `dist/`.
## Out of scope
Same list as packet 3a.
## Response file
Write `docs/execution/packet-developer-3d-response-99311ce6.md`, same package shape as 3a, `tasks: none`.
Run `npm test`, `npm run lint` and `npm run build`, and report each. State what was not run (for example the favicon in a browser tab and the toggle in a fresh profile).
End with the stop block.

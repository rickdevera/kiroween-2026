<!--
Copyright (c) 2025 Richard Devera. All rights reserved.
This file is part of kiroween-2026, a proprietary software product.
Unauthorized copying, distribution, or modification is strictly prohibited.
-->
# Developer packet
```yaml
kit: gated-workflow
version: 0.1.74
uuid: ff8f1977-1d16-4975-90c1-bb502db61f84
title: NORAD Zombie Defense — Phase 3 big board, and tasks.md Phase 0–2 check-off
persona: Developer
branch: main
next: Git
depends_on: none
```
## Contract
- requirements.md (R4.1–R4.4)
- design.md (Component 6 Board renderer; Error handling: burst; Data model: QueryEvent)
- tasks.md (Phase 3; check-off of Phases 0–2)
- .kiro/steering/tech.md (Map rendering: Canvas 2D, equirectangular/Mercator, no D3; basemap from lightweight TopoJSON rendered once)
- .kiro/steering/structure.md (client code in src/client/board/; client MUST NOT import from src/server)
- .kiro/steering/product.md (original art, kid-safe, DEMO MODE label rule)
## Scope
1. **World map and house marker (R4.1).** Canvas 2D board in `src/client/board/`. Basemap drawn once from a TopoJSON world file under `data/`, then animation frames on top. A house marker at a default coordinate held in one named constant. No settings UI for it.
2. **Zombie launches and allowed arcs (R4.2, R4.3).** A blocked event launches a zombie from its origin lat/lon toward the house. An allowed event draws a low-key arc from the house. Cartoonish, original shapes drawn in canvas. No third-party art.
3. **Burst handling and object cap (R4.4).** Queue incoming events, cap visible objects, aggregate extras into a "horde" marker (design.md Error handling).
4. **Input to the board.** The board takes events through a client-side function the board exports. The client declares its own event type. It does not import from `src/server`. A dev-only harness in the browser feeds synthetic events so the board can be seen. Wiring the board to the backend event stream is not in Phase 3. Do not add a server route.
5. **Pure logic tests.** Projection (lat/lon to canvas x/y), object cap, and horde aggregation are pure functions with Vitest tests. Use fast-check where an invariant fits (projected points inside canvas bounds; visible objects never exceed the cap; no event is lost between visible and horde counts).
6. **tasks.md check-off.** Check `[x]` for: all Phase 0 items except "Request Kiro credits"; all four Phase 1 items; all three Phase 2 items. Check the three Phase 3 items only when the work above runs and the tests pass. Change no other line in `tasks.md`.
## Decisions already made
- Canvas 2D, no D3 (tech.md). `topojson-client` and a public-domain world TopoJSON (e.g. `world-atlas`) may be added to read and draw the basemap. Name any added dependency in the response.
- Demo-mode label is a Phase 5 / settings concern unless the contract names it for the board. Leave unchanged.
## Out of scope
- Phase 4 and later: missiles, hit detection, tally, DEFCON, insight panel, settings, accessibility pass, theme pass.
- Backend event stream, any server change, any network call carrying a domain.
- Screen lock or UI Designer work.
- Deploy.
## Response file
Write `docs/execution/packet-developer-response-ff8f1977.md`.
```
package:
  about: <what was asked, and what now stands, one sentence>
  comments:
    files: <paths written>
  ran:
    - <exact step, in the order you ran it>
  result: <what happened>
  recommendation: <optional>
```
Include in `ran` and `result` that `npm test`, `npm run lint` and `npm run build` were run, and what each reported. State what was not run (for example, no visual check in a browser).
End with the stop block.
## Human patch
Human patch: npm run lint and npm run build must pass. This is part of this packet. Fix only the two known failures, nothing else:
1. `tests/server/pihole/client.test.ts:16` remove the unused `Mock` import.
2. `src/server/mapper/mapper.ts:47` remove the `company: undefined` property from `UNKNOWN_ORIGIN` so it satisfies `exactOptionalPropertyTypes`. Keep `Origin` in `src/server/types.ts` unchanged.
This patch overrides the "no server change" and "out of scope" lines for those two edits only. Run `npm test`, `npm run lint` and `npm run build` after, and append the steps and results to the existing response file `docs/execution/packet-developer-response-ff8f1977.md` under a "Human patch" heading. End with the stop block.

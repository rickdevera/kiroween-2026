<!--
Copyright (c) 2025 Richard Devera. All rights reserved.
This file is part of kiroween-2026, a proprietary software product.
Unauthorized copying, distribution, or modification is strictly prohibited.
-->
# Developer response ff8f1977
```yaml
kit: gated-workflow
version: 0.1.74
uuid: ff8f1977-1d16-4975-90c1-bb502db61f84
persona: Developer
```
```
package:
  about: Asked for the Phase 3 big board and the tasks.md check-off. The board code, pure-logic tests, dev harness and check-off now stand, but `npm run lint` and `npm run build` still fail on server files outside this packet.
  comments:
    files:
      - src/client/board/types.ts (client-declared BoardEvent, state, config)
      - src/client/board/projection.ts (HOUSE_LOCATION constant, equirectangular project, arcPoint)
      - src/client/board/queue.ts (pure enqueue/step: cap, queue, horde aggregation)
      - src/client/board/draw.ts (TopoJSON rings, basemap drawn once offscreen, house, zombie, arcs, horde marker)
      - src/client/board/board.ts (createBoard returns pushEvent; rAF loop)
      - src/client/board/harness.ts (dev-only synthetic feed with a 400-event burst every 15 s)
      - src/client/main.ts (rewritten; harness runs only under import.meta.env.DEV)
      - src/client/index.html, src/client/vite-env.d.ts (Vite needed an entry page and client types)
      - data/world-land-110m.json (copied from world-atlas 2.0.2, ISC)
      - tests/client/board/projection.test.ts, queue.test.ts, draw.test.ts
      - tasks.md (14 boxes checked: Phase 0 except credits, Phase 1, Phase 2, Phase 3)
      - package.json, package-lock.json (dependencies below)
      - tsconfig.json ("DOM" added to lib so client code compiles)
      - tsconfig.test.json (added exclude without "tests"; the inherited exclude hid every test file from ESLint's parser project)
    dependencies added: topojson-client ^3.1.0, world-atlas ^2.0.2 (runtime); @types/topojson-client, @types/topojson-specification (dev).
    notes:
      - BoardEvent carries status and a resolved origin lat/lon only. No domain string reaches the board.
      - No server file changed. No server route added. No network call except fetching the local basemap file.
      - Invariant tested: active + queue + horde + finished == pushed after every push or step; active <= cap; queue <= queueMax.
      - Demo-mode label left unchanged, as the packet says.
  ran:
    - npm test (baseline, before changes): 4 files, 56 tests passed.
    - npm run lint (baseline): 4 errors, all "file not found in provided project" for tests/server/*.test.ts.
    - npm run build (baseline): tsc failed on src/client/main.ts (no DOM lib) and src/server/mapper/mapper.ts(47,7) TS2375.
    - npm i topojson-client world-atlas; npm i -D @types/topojson-client @types/topojson-specification.
    - Wrote the board code, tests and config edits listed above; ran prettier --write on src/client and tests/client.
    - npm test (after): 7 files, 66 tests passed (10 new: projection 4, queue 5, draw 1).
    - npm run lint (after): 1 error, tests/server/pihole/client.test.ts 16:15 'Mock' is defined but never used. All client files and the other tests lint clean.
    - npm run build (after): tsc reports one error, src/server/mapper/mapper.ts(47,7) TS2375 (exactOptionalPropertyTypes, company: undefined). tsc stops the `&&` chain, so vite build did not run in this command.
    - npx vite build (separate, to check the client): succeeded, 23 modules, dist/client/index.html, a 55 kB basemap asset, and a 6.7 kB JS bundle.
    - Not run: no browser run, so no visual check of the map, house, zombies, arcs, horde marker or burst frame rate. The dev server was not started. The harness was not exercised.
  result: Tests pass. The two remaining failures, the unused `Mock` import in tests/server/pihole/client.test.ts and the mapper.ts TS2375 error, both existed before this packet and sit in server files, which the packet puts out of scope. I did not touch them. The `npm run build` script therefore still exits non-zero until the mapper line is fixed. Client code type-checks (tsc reported no client errors) and bundles with `npx vite build`. I checked the three Phase 3 boxes on the basis of passing tests, a successful client bundle and a type-clean client, without a visual browser run. If the human's regression shows the board does not draw, uncheck them.
  recommendation: Issue a small packet for the two server-file fixes (`company` handling in mapper.ts, unused `Mock` import) so lint and build exit 0. Open the dev server and look at the board before approve git commit.
```
blocked: none
outcome: continue
desired outcome: Lead launches the next persona. This session is finished. You stay in the Lead session.

## Human patch
```
package:
  about: Fix the two known lint and build failures so `npm run lint` and `npm run build` exit 0. Both now pass.
  comments:
    files:
      - tests/server/pihole/client.test.ts (removed unused `import type { Mock } from "vitest"`, was line 16)
      - src/server/mapper/mapper.ts (removed `company: undefined,` from UNKNOWN_ORIGIN; the property was on line 51, and tsc reported the object literal start at line 47)
    notes:
      - `src/server/types.ts` unchanged. No other line touched.
  ran:
    - Removed the `Mock` import line.
    - First attempt at the mapper edit targeted line 47 and matched nothing. Checked with grep; the property is on line 51. Removed it there.
    - git diff on src/server confirmed a one-line deletion in mapper.ts.
    - npm test: 7 files, 66 tests passed.
    - npm run lint: exit 0, no output errors.
    - npm run build: tsc passed, vite build succeeded (23 modules; dist/client/index.html, 55.21 kB basemap asset, 6.74 kB JS bundle).
    - Not run: no browser run, no visual check of the board; dev server not started.
  result: All three commands pass. The earlier recommendation for a server-fix packet is met.
  recommendation: Open the dev server and look at the board before approve git commit.
```
blocked: none
outcome: continue
desired outcome: Lead launches the next persona. This session is finished. You stay in the Lead session.

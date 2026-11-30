<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# Developer response (3d)
```yaml
kit: gated-workflow
version: 0.1.74
uuid: 99311ce6-294f-4afb-a3ac-447b7d08ff63
packet: docs/execution/packet-developer-3d-99311ce6.md
persona: Developer
```
```
package:
  about: Packet 3d asked for the RFE-001 test names and judge fixes J4, J6, J8 and J10. The faces tests now cite R4.5-R4.7 and launch order. The board line reads `Your hits <n>`. Auto-defense starts off unless a stored choice says on. The package description no longer names a trademark. An original SVG favicon is served and linked.
  comments:
    files:
      - tests/client/faces/faces.test.ts. Only the describe and it names changed (lines 42, 43, 59, 66). The faceAt describe is now "faceAt: launch order (R4.5, R4.6, R4.7)". No assertion changed.
      - src/client/status/status.ts:110. "Game score (zombies shot) " became "Your hits ". Score logic, recordScore and every statistic are unchanged. "Confirmed hits" in src/client/fallen/panel.ts is not touched (R12.7).
      - tests/client/status/hud.test.ts. Imports recordScore. New case "labels the game score Your hits, apart from Confirmed hits (R6.2, R12.7)" asserts `Your hits 4` and no "Game score" or "Confirmed hits" in the board lines.
      - tests/client/status/status.test.ts. The "formats plain text lines" case also asserts `Your hits 0` and no "Game score".
      - src/client/settings/prefs.ts:17-20. New pure function resolveAutoDefense(stored), which returns `stored ?? false`. It sits with the other start-state resolvers in the same module.
      - tests/client/settings/prefs.test.ts. New describe "resolveAutoDefense (R5.4, tech steering Decision 4)" covers undefined -> false, true -> true and false -> false.
      - src/client/main.ts:6 imports resolveAutoDefense. main.ts:420-421 sets `toggle.checked = resolveAutoDefense(stored.autoDefense)` and then always calls `board.setAutoDefense(toggle.checked)`, so the board matches the toggle on start whether it is on or off. The change listener is unchanged.
      - src/client/board/board.ts:57-60. The setAutoDefense doc comment no longer says "Default on". It now says main.ts sets the state from the toggle on start, off unless a stored choice says on (R5.4), and that perimeter detonation (R5.3) and manual fire work either way. The board's internal `let auto = true` (line 97) is unchanged. main.ts overrides it before the first event, and the packet asked only for the comment.
      - package.json:4. The description now reads "Pi-hole companion: blocked DNS queries as a command-center big board." Nothing else in package.json changed.
      - src/client/public/favicon.svg (new, 744 bytes). Original art: a green-phosphor zombie head with uneven eyes, brow scars and a stitched mouth on a dark rounded square (#020805, #2f9e55, #9dffb4 from the board palette). It starts with the `<!-- -->` SPDX header. vite.config.ts sets root to src/client and does not set publicDir, so Vite's default public dir is src/client/public.
      - src/client/index.html:11. Added `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />`.
      - docs/execution/packet-developer-3d-response-99311ce6.md
    tasks: none
    notes:
      - R5.3 and R5.4 perimeter detonation are unchanged. stepDefense still detonates in the band with auto off. tests/client/board/defense.test.ts already steps with auto = false (line 113 default, lines 168, 180, 259) and still passes.
      - A browser profile that already stored autoDefense = true keeps auto-defense on. This follows the packet ("the stored value when present"). The judge sessions may have seen ON for this reason too.
      - The doc comments in status.ts:34 and :52 and board/types.ts:79 still say "Game score". These are code comments that use the R5.5 and R6.2 term, not visible copy, so they were left alone.
  ran:
    - Read docs/persona/packet-session-generic.md, docs/persona/packet-persona-developer.md, docs/execution/packet-developer-3d-99311ce6.md, the 3a packet (package shape and out-of-scope list), the 3c response and docs/judge/findings/summary-2026-11-27-1041.md.
    - Read requirements.md R5 and R6.2 and the R9.1 and R9.2 lines, plus rfe-001-faces-round-robin.md (all of it, including section 8).
    - Read tests/client/faces/faces.test.ts, src/client/status/status.ts:95-120, tests/client/status/hud.test.ts, tests/client/status/status.test.ts, src/client/settings/prefs.ts, tests/client/settings/prefs.test.ts, src/client/main.ts:405-430, src/client/board/board.ts:50-60 and :90-100, vite.config.ts, src/client/index.html head and the #auto-defense checkbox (line 599, no checked attribute), and package.json.
    - Renamed the four faceAt describe and it names in faces.test.ts.
    - Added the Your hits assertions to hud.test.ts and status.test.ts and the resolveAutoDefense describe to prefs.test.ts.
    - npx vitest run tests/client/status tests/client/settings/prefs.test.ts tests/client/faces. 4 failed, as expected (2 resolveAutoDefense, 1 hud Your hits, 1 status formats plain text lines). 61 passed, including faces.test.ts at 10 of 10 after the rename.
    - Edited status.ts:110, prefs.ts (resolveAutoDefense), main.ts (import, toggle start), the board.ts comment and the package.json description.
    - Wrote src/client/public/favicon.svg and added the icon link to src/client/index.html.
    - npx prettier --write on the 8 changed .ts files (all unchanged), then npx prettier --check src/client/index.html package.json (pass).
    - npm test
    - npm run lint
    - npm run build
    - ls -la dist/client/favicon.svg, and grep for the icon link in dist/client/index.html
    - git --no-pager diff package.json
    - xmllint --noout src/client/public/favicon.svg
    - grep -rn -i "zombies shot|wargames" src tests package.json
    - Not run: the favicon in a browser tab, or a check that /favicon.ico no longer logs a 404. The page now declares the SVG icon, but some browsers may still request /favicon.ico. Not run: the toggle in a fresh browser profile with no stored settings, or a check that the HUD reads Auto-defense OFF and no auto missiles fly while zombies still detonate in the band. Not run: the `Your hits` line on the board next to The Fallen panel. No browser tool was available in this session, and no dev server was started.
  result: The 4 new tests failed before the code change and passed after it. npm test passed 537 of 537 tests in 54 files. npm run lint (eslint src tests) exited 0 with no findings. npm run build (tsc plus vite build) exited 0, and Vite copied favicon.svg into dist/client (744 bytes). dist/client/index.html has the icon link. The package.json diff is the one description line. xmllint parsed the SVG. The grep finds "zombies shot" only in the board/types.ts:81 comment, and "wargames" only in the tests/client/theme.test.ts:41 ban regex.
  recommendation: Before approving, run `npm run dev:server` and `npm run dev:client`, then open the board in a private window. Check that the tab shows the zombie-head icon. Check that the HUD reads `Auto-defense OFF` and `Your hits 0`, that zombies still detonate in the perimeter band, and that the settings toggle turns auto-defense on and stays on after a reload. In a profile that already stored auto-defense on, it will stay on (stored value wins). README.md and docs/*.md may still say auto-defense defaults on or quote "Game score". Those files belong to Technical Writer after close.
```
```
blocked: none
outcome: continue
desired outcome: Lead launches the next persona. This session is finished. You stay in the Lead session.
```

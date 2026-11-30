<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# Developer response (3c)
```yaml
kit: gated-workflow
version: 0.1.74
uuid: 99311ce6-294f-4afb-a3ac-447b7d08ff63
packet: docs/execution/packet-developer-3c-99311ce6.md
persona: Developer
```
```
package:
  about: Packet 3c asked for RFE-002 (R8.26-R8.33, R5.6, R8.21) in code and tests. The board now shows the title `ZWACS · Threat Level Dashboard` with an (i) button at the top center, the source label and replay clock directly below it, and the R8.26 instructions popover at the bottom center. One of drawer, dialog and popover is open at a time, and attract mode runs on the wall clock from page load.
  comments:
    files:
      - src/client/settings/attract.ts (new, 91 lines). Holds attractView, the pure function of (now, start, last input, blocked) the design names. It also holds the step functions attractTick and attractInput, plus isAttractInput and createAttract.
      - src/client/settings/info.ts (new, 72 lines). Holds TITLE_TEXT and INFO_TEXT, the outside-click rule outsidePointerAction, and the layout rules titleTop, titleMaxWidth and popoverMaxWidth (R8.29).
      - src/client/settings/dialog.ts. Panels gains `info` (line 14). nextPanels covers nine actions, and opening any panel closes the other two (line 36). popoverKeyRoute is new (line 74).
      - src/client/tuning.ts:52-56. ATTRACT_SHOW_MS 10000, ATTRACT_HIDE_MS 20000, ATTRACT_IDLE_MS 60000.
      - src/client/index.html. CSS for #top-center (line 295), #title-bar, #info-open and #info-popover (line 345). #mode-label and #replay-clock lose their absolute positions and sit inside the column. Markup for #top-center (line 521) and #info-popover (line 537).
      - src/client/main.ts. showInfo (161) and applyPanels with info. placeOf (175). The (i) click, which runs audio.start, toggle-info and focus on (i) (184). The document pointerdown outside-click rule (192). The attract state and its capture-phase pointerdown and keydown listeners (198). layoutCenter on resize and every 250 ms (237). The attract tick every 250 ms plus one at load (253). The popover branch in the keydown handler (296).
      - tests/client/settings/attract.test.ts (new)
      - tests/client/settings/info.test.ts (new)
      - tests/client/settings/dialog.test.ts. The nextPanels cases now use three panels and add info: false to each state. Popover key route cases are new.
      - .kiro/specs/zwacs/tasks.md (three checkboxes)
      - docs/execution/packet-developer-3c-response-99311ce6.md
    tasks: .kiro/specs/zwacs/tasks.md lines 117, 118 and 119 are the three Phase 5k lines (title and popover, attract mode, tests). Each changed from [ ] to [x]. No other line changed by this packet. Line 84 also shows in the diff, but packet 3b made that change.
    notes:
      - Popover text: index.html renders the three keys as <kbd>i</kbd>, <kbd>s</kbd> and <kbd>h</kbd> where R8.26 has backticks. I read the backticks as spec markup, not text. The visible and read-aloud text equals the R8.26 sentence without backticks, and a test asserts it word for word.
      - Focus. Showing or hiding the popover never moves focus. The (i) button keeps focus on open and closes on a second activation. Esc closes the popover and focuses (i). An outside click closes it without moving focus. Opening the drawer or dialog from the popover moves focus as before.
      - Attract mode and input. Pointerdown and keydown count as input, in the capture phase on the document. Pointermove is never listened to. A popover that attract mode opened closes on input, unless the event target is inside the popover or the (i) button. In that case the popover stays open and passes to the user, so the hide window does not close it.
      - Attract mode over a user-opened popover. If attract mode restarts after 60 s idle while the user's popover is still open, attract mode takes it over and closes it at the end of that show window. This is my reading of R8.31 ("show, then hide, and repeat"). The contract does not name this case.
      - Esc during an attract-mode show with focus off the popover. The capture-phase attract listener closes the popover first, so Esc does not then move focus to (i). This follows R8.33, which says attract mode never moves focus. Esc with focus on the popover or (i) closes it and focuses (i), as R8.27 says.
      - Audio. Attract mode dispatches no events and calls no audio code. A real click or key on (i) calls audio.start, the same way the gear does (R8.8, R8.24). The window-level first-action listeners are unchanged.
      - Live region. The popover is role="group" with aria-label "How to play". It has no aria-live, no status role and no modal. The existing #mode-label role="status" moved into the column unchanged.
      - Layout (R8.29). The title, label and clock form one centered column (#top-center). main.ts measures the HUD, the top-right bar and the column. titleTop keeps the column in the top row when it clears both by 8 px, and otherwise drops it 8 px below the lower of the two. The column's max width is the viewport less 12 px margins, so long text wraps. The popover's max width keeps it 8 px right of the #corner-left stack (The Fallen panel and legend) when that stack has a size, and inside 12 px margins when it does not. Centering uses left: 0, right: 0, margin auto and fit-content, not translateX(-50%), so width is not capped at 50 vw. Both elements have z-index 2, under the drawer's 3.
      - R8.30. info.ts and attract.ts read no domain, event, counter, status or score, and tests check their imports and code. main.ts gives them only time, panel state and event targets. Nothing they do changes a statistic, score or Threat Level.
      - Prettier reformatted only my new lines in main.ts and info.test.ts. index.html already passed prettier --check.
  ran:
    - Read docs/persona/packet-session-generic.md, docs/persona/packet-persona-developer.md, docs/execution/packet-developer-3c-99311ce6.md, the 3a packet (package shape and out-of-scope list) and the 3b response.
    - Read requirements.md R5.1-R5.8 and R8.1-R8.33, design.md "Title, instructions and attract mode", tasks.md Phase 5k and rfe-002-title-and-instructions.md (all of it, section 7 answers included).
    - Read src/client/index.html, src/client/main.ts, src/client/settings/dialog.ts, src/client/tuning.ts, src/client/board/board.ts:185-245, src/client/board/crosshair.ts, src/client/board/keyboard.ts, src/client/status/hud.ts and tests/client/settings/dialog.test.ts.
    - Wrote src/client/settings/dialog.ts (three panels, popoverKeyRoute), the src/client/tuning.ts constants, src/client/settings/attract.ts and src/client/settings/info.ts.
    - Updated tests/client/settings/dialog.test.ts. Wrote tests/client/settings/attract.test.ts and tests/client/settings/info.test.ts.
    - Edited src/client/index.html (CSS and markup) and src/client/main.ts (wiring).
    - npx vitest run tests/client/settings. 1 failed. The info.ts "no traffic data" check matched the word "insights" inside the fixed copy. I changed the test to check code with string literals blanked out.
    - npx vitest run tests/client/settings. 77 of 77 passed.
    - npx prettier --write on the 8 changed .ts files, then npx prettier --check src/client/index.html.
    - npm test
    - npm run lint
    - npm run build
    - Edited .kiro/specs/zwacs/tasks.md lines 117-119 from [ ] to [x]. Ran git --no-pager diff -U0 .kiro/specs/zwacs/tasks.md.
    - Not run: a browser check of the layout at several widths, including the title drop below the HUD and the popover clear of The Fallen panel. Not run: the cursor over the title, (i) and popover; Tab order; Enter and Space on (i); Esc and outside click; a map click that closes the popover and fires; the 10 s show, 20 s hide and 60 s restart in real time; reduced motion; a screen reader check that attract mode is not announced. No browser tool was available in this session, and no dev server was started.
  result: The settings tests passed 77 of 77. npm test passed 534 of 534 tests in 54 files. npm run lint exited 0 with no findings. npm run build (tsc plus vite build) exited 0 and built dist/client. prettier --check passed for index.html. The tasks.md diff shows lines 117-119 changed from [ ] to [x], plus line 84 from packet 3b.
  recommendation: Before approving, run `npm run dev:server` and `npm run dev:client`. Check these: the popover shows on load and hides after about 10 s. A click on the map during the show closes it and fires. (i) opens and closes it by click, Enter and Space, with Esc returning focus to (i). Narrow the window until the title drops below the HUD, and check the popover stays right of The Fallen panel above 700 px. Decide whether attract mode should take over a popover the user opened (see notes); the code does today. README.md, docs/getting-started.md and docs/runbook.md do not yet mention the title, the (i) button or attract mode (RFE-002 section 6). Those files belong to Technical Writer after close.
```
```
blocked: none
outcome: continue
desired outcome: Lead launches the next persona. This session is finished. You stay in the Lead session.
```

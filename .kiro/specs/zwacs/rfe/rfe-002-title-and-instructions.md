<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# RFE-002: Arcade-style title, (i) instructions popover and attract mode

status: merged into requirements.md, design.md and tasks.md (2026-11-28); questions 1 and 8 keep the recommended answer; code and tests still to do (Phase 5k)

## 1. Finding

Judge ID: **J7** (Judge, Mesters), run 2026-11-27-1041. The board has no on-screen title and no line that says what the zombies are or how to play. The instruction to aim and fire exists only in the canvas `aria-label`, and the pointer is hidden over the board by `#board { cursor: none }` (`src/client/index.html:43-48`). A sighted first-time viewer is not told they can shoot.

This RFE uses an old arcade cabinet layout:
- The title sits at the top center, with an (i) button beside it.
- The instructions popover sits at the bottom center, where an arcade shows "PRESS START".
- The board runs an **attract mode**. On page load the popover shows for 10 s. Then the board plays on its own for 20 s with the popover hidden, and the cycle repeats until someone clicks, taps or presses a key. After 60 s with no input, attract mode starts again.

The popover is reachable by keyboard, closes with Esc, and is one of the overlays R8.21 allows one at a time. It does not animate under reduced motion, never blinks, and never moves focus by itself. Attract mode runs in every source mode (live and replay).

## 2. Current spec text

No requirement names a title, on-screen instructions or attract mode today. These lines are affected:

| File | Location | Current text (exact) |
|---|---|---|
| requirements.md | R5.6 (line 80) | `6. THE SYSTEM SHALL show a crosshair that follows the pointer over the map, in place of the default cursor. WHEN the crosshair is over a zombie's hitbox, THE SYSTEM SHALL show a lock-on state. THE SYSTEM SHALL show the normal cursor over the HUD and the drawer.` |
| requirements.md | R8.21 (line 122) | `21. THE SYSTEM SHALL have at most one of the settings dialog and the insight drawer open at a time: opening one closes the other. The normal cursor SHALL show over the dialog (R5.6). While the dialog has focus, the `s` key SHALL close it and the `h` and `i` keys SHALL do nothing.` |
| requirements.md | R12.6 (line 166), unchanged, cited for placement | `6. THE SYSTEM SHALL NOT intercept pointer input over the panel, SHALL hide it on small screens, and SHALL keep it clear of the HUD (top left), the settings and mute buttons (top right) and the drawer.` |
| design.md | Defense behavior, crosshair (line 119) | `- Crosshair: drawn on the canvas at the pointer position (or the keyboard-controlled position); it replaces the default cursor over the map only. Lock-on uses the same fixed hitbox as hit detection, so the crosshair and the shot always agree. Lock-on differs by shape and brightness, not color alone, and is static under reduced motion.` |

## 3. Proposed text

### Where the new requirements go

**R8.26-R8.33** in R8 "Accessibility and controls". R8 already holds the on-screen controls, the settings dialog (R8.18-R8.25) and the one-overlay rule (R8.21). Each line holds one obligation, so each test can cite one line.

### New lines, requirements.md R8.26-R8.33 (after R8.25)

> 26. THE SYSTEM SHALL show the title `ZWACS · Threat Level Dashboard` on the board at all times, followed by an (i) button with an accessible name and reachable with Tab. WHEN the user activates the (i) button by pointer, Enter or Space, THE SYSTEM SHALL open a small instructions popover with this text: "Zombies are DNS queries your Pi-hole blocked. Click one to fire at it. Arrows move the crosshair, Space or Enter fires. `i` insights, `s` settings, `h` Halloween."
>
> 27. WHEN the user presses Esc or activates the (i) button again, THE SYSTEM SHALL close the popover and return focus to the (i) button. WHEN the user clicks outside the popover, THE SYSTEM SHALL close it without moving focus. A click on the map that closes the popover SHALL also fire as usual (R5.1).
>
> 28. While the popover has focus, arrows, Space and Enter SHALL NOT move the crosshair or fire (R5.7, R8.20).
>
> 29. THE SYSTEM SHALL place the title and its (i) button at the top center of the board, with the source label and replay clock directly below the title, and the instructions popover at the bottom center. All of them SHALL sit below the drawer in stacking order and clear of the HUD (top left), the mute and settings buttons (top right) and The Fallen panel and legend (lower left, R12.6). At any width, the title SHALL NOT overlap the HUD or the top-right buttons, and at any width where The Fallen panel or legend is shown, the popover SHALL NOT overlap them.
>
> 30. WHERE reduced motion is on, THE SYSTEM SHALL show and hide the popover without animation (R8.3). The popover SHALL NOT blink. The title and popover SHALL NOT read or show any domain or traffic data, and SHALL NOT change any statistic, score or Threat Level.
>
> 31. WHEN the page loads, THE SYSTEM SHALL start attract mode: it SHALL show the instructions popover for `ATTRACT_SHOW_MS` (10000), then hide it for `ATTRACT_HIDE_MS` (20000) while the board keeps running as usual, and repeat. Attract mode SHALL run in every source mode, live and replay (R2.1).
>
> 32. WHEN the user clicks, taps or presses a key, THE SYSTEM SHALL end attract mode. The popover SHALL close, unless that input was on the popover or the (i) button. Pointer movement alone SHALL NOT count as input. WHEN no click, tap or key press has happened for `ATTRACT_IDLE_MS` (60000), THE SYSTEM SHALL start attract mode again (R8.31).
>
> 33. Attract mode SHALL NOT move focus, SHALL NOT count as a user action for starting audio (R8.8), and SHALL NOT be announced as a live region. While the drawer or the settings dialog is open, attract mode SHALL NOT open the popover. Attract timing SHALL use the wall clock, not replay time.

### requirements.md R5.6, replace with

> 6. THE SYSTEM SHALL show a crosshair that follows the pointer over the map, in place of the default cursor. WHEN the crosshair is over a zombie's hitbox, THE SYSTEM SHALL show a lock-on state. THE SYSTEM SHALL show the normal cursor over the HUD, the drawer, the title and its (i) button, and the instructions popover (R8.26).

### requirements.md R8.21, replace with

> 21. THE SYSTEM SHALL have at most one of the settings dialog, the insight drawer and the instructions popover (R8.26) open at a time: opening one closes the others. The normal cursor SHALL show over the dialog and the popover (R5.6). While the dialog has focus, the `s` key SHALL close it and the `h` and `i` keys SHALL do nothing. While the popover is open, `i` and `s` SHALL open their panel and close the popover, and `h` SHALL toggle Halloween mode as usual.

### design.md, new section (after "Settings dialog")

> ## Title, instructions and attract mode
> - Arcade layout. Top center: the title text `ZWACS · Threat Level Dashboard` and an (i) `<button>` with `aria-expanded`, `aria-controls` and an accessible name such as "How to play". `#mode-label` and `#replay-clock` move down to sit directly below the title. Bottom center: the instructions popover, a small panel, not a modal dialog, so it has no focus trap (R8.26, R8.27, R8.29).
> - Both elements sit above the canvas and below the drawer (z-index 2, the same as the HUD and source label). They take pointer input, so the board treats them like the HUD: entering one shows the normal cursor and hides the crosshair (R5.6). `#board { cursor: none }` stays on the canvas only.
> - Open and close are pure rules beside `nextPanels` in `src/client/settings/dialog.ts`: `Panels` gains `info`, with `open-info`, `close-info` and `toggle-info` actions. Opening any of dialog, drawer or info closes the other two (R8.21).
> - Key routing while the popover has focus is one pure function, like `dialogKeyRoute`: Esc closes; `i` and `s` open their panel; `h` toggles Halloween mode; arrows, Space and Enter stay on the popover and never reach the board (R8.20, R8.28). This already holds by structure: board keys listen on the canvas only (`src/client/board/board.ts:241`).
> - Outside click: a document-level pointerdown outside the popover closes it and does not move focus or stop the event, so a click on the map still fires (R8.27).
> - Attract mode: constants `ATTRACT_SHOW_MS` (10000), `ATTRACT_HIDE_MS` (20000) and `ATTRACT_IDLE_MS` (60000) in `src/client/tuning.ts`. One pure function of (now, attract start time, last input time, drawer or dialog open) returns whether attract mode is on and whether the popover shows, so the cycle is testable without the browser. Input is pointerdown and keydown on the document; pointermove is not input. Attract mode only opens and closes the popover through the `info` panel actions, never moves focus, and does not start audio (R8.31-R8.33).
> - Reduced motion: the popover shows and hides with no transition. It never blinks, so it adds nothing to the flash budget (R8.3, R8.30, R12.4).
> - The text is fixed copy. No domain, event or counter is read.

### design.md line 119, replace with

> - Crosshair: drawn on the canvas at the pointer position (or the keyboard-controlled position); it replaces the default cursor over the map only, not over the HUD, the drawer, the title or the instructions popover. Lock-on uses the same fixed hitbox as hit detection, so the crosshair and the shot always agree. Lock-on differs by shape and brightness, not color alone, and is static under reduced motion.

### tasks.md, new phase (after Phase 5j)

> ## Phase 5k: Title, instructions and attract mode
> - [ ] Title `ZWACS · Threat Level Dashboard` and (i) button at the top center, source label and replay clock moved below it; instructions popover at the bottom center with the R8.26 text; Tab reach, Enter and Space open, Esc and a second activation close and return focus, outside click closes without moving focus and a map click still fires; normal cursor over title and popover; one of drawer, dialog and popover open at a time; no animation and no blinking; clear of HUD, top-right buttons, The Fallen panel and drawer (R5.6, R8.21, R8.26-R8.30)
> - [ ] Attract mode: on page load show the popover 10 s, hide 20 s, repeat; a click, tap or key ends it; 60 s with no input starts it again; never moves focus, never starts audio, waits while the drawer or dialog is open; wall clock; all source modes (R8.31-R8.33)
> - [ ] Tests: the overlay rule with three panels; popover key routing never fires or moves the crosshair; an outside click on the map closes the popover and fires; the popover text names no domain; the attract cycle timing, end on input, restart after idle, no open while drawer or dialog is open, pointer movement is not input (R5.6, R8.20, R8.21, R8.26-R8.33)

## 4. Spec files to update (contract)

| File | Line or section |
|---|---|
| `.kiro/specs/zwacs/requirements.md` | R5.6 (line 80), amended |
| `.kiro/specs/zwacs/requirements.md` | R8.21 (line 122), amended |
| `.kiro/specs/zwacs/requirements.md` | New R8.26-R8.33, after R8.25 (line 126) |
| `.kiro/specs/zwacs/design.md` | Defense behavior, crosshair (line 119) |
| `.kiro/specs/zwacs/design.md` | New section "Title, instructions and attract mode", after "Settings dialog" |
| `.kiro/specs/zwacs/tasks.md` | New Phase 5k, after Phase 5j |

## 5. Steering to update (not contract)

None required. `.kiro/steering/structure.md` already lists `src/client/settings/`, where the proposed pure rules go. `.kiro/steering/product.md` content rules are met: the title, the text and the term "attract mode" use no trademarked names.

## 6. Other files affected (for later uuids, not changed now)

| Path | What |
|---|---|
| `src/client/index.html:43-48` | `#board { cursor: none }` stays. Add the title element and (i) button (top center) and the popover (bottom center), with CSS for z-index 2, normal cursor, no transition, no blinking. |
| `src/client/index.html:293-330` | Move `#mode-label` (`top: 12px`) and `#replay-clock` (`top: 54px`) down below the title. |
| `src/client/tuning.ts` | Add `ATTRACT_SHOW_MS`, `ATTRACT_HIDE_MS`, `ATTRACT_IDLE_MS`. |
| `src/client/main.ts:109` (overlay state), `:171-212` (keydown handler) | Wire the (i) button, the popover state, its key route, the attract timer and the document input listeners. |
| `src/client/settings/dialog.ts` | Add `info` to `Panels` and the three info actions to `nextPanels`; add a popover key route function. |
| New pure module for attract timing, for example `src/client/settings/attract.ts` | The attract cycle function (R8.31-R8.33). |
| `src/client/board/board.ts:203-206` | No change needed: the "over UI" check already treats any element other than the canvas and body as UI, so the new elements show the normal cursor (R5.6). Cover it with a test only. |
| `tests/client/settings/dialog.test.ts` | Extend `nextPanels (R8.21)` to three panels; add popover key route tests. |
| New `tests/client/settings/attract.test.ts` | Property-based tests for the attract cycle. |
| `README.md`, `docs/getting-started.md`, `docs/runbook.md` | Mention the title, the (i) button and attract mode in the board description and the manual check list. |

## 7. Open questions for the human

1. R8.26-R8.33 in R8 or a new requirement group? Recommended and kept: R8.
2. Placement? **Answered:** arcade layout. Title at the top center, source label and replay clock below it, popover at the bottom center.
3. The title says "Threat Level", which depends on RFE-003. **Answered:** RFE-003 is merged, so the title keeps "Threat Level".
4. "Fling candy-corn" is only true in Halloween mode. **Answered:** neutral fixed wording, "Click one to fire at it".
5. Should the popover open by itself (J7)? **Answered:** yes, as attract mode. Show 10 s, hide 20 s while the board just runs, repeat until input; restart after 60 s with no input; every source mode.
6. Should a key open the popover? **Answered:** no new key.
7. Is the popover hidden on small screens? Kept: always shown; R8.29 keeps it clear of the lower-left stack.
8. Does activating the (i) button count as the first user action for audio? Recommended and kept: yes. Any click or key already counts under R8.8. Attract mode itself never counts (R8.33).
9. When the popover is open and the user clicks the map? **Answered:** the popover closes and the shot fires.

## 8. Tests affected

- New: `tests/client/settings/dialog.test.ts` cases for three-way `nextPanels` and the popover key route (R8.21, R8.28).
- New: an outside click on the map closes the popover and still fires (R8.27).
- New: attract cycle property tests. For any time, the popover shows exactly in the 10 s windows of each 30 s cycle; any input ends attract mode; attract mode restarts exactly 60 s after the last input; it never opens while the drawer or dialog is open; pointer movement never counts as input (R8.31-R8.33).
- Changed: existing `nextPanels (R8.21)` and `dialog keys (R8.19-R8.21)` cases keep passing with `info: false` added to each state.

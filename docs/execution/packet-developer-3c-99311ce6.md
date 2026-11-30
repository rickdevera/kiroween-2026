<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# Developer packet (3c)
```yaml
kit: gated-workflow
version: 0.1.74
uuid: 99311ce6-294f-4afb-a3ac-447b7d08ff63
title: Judge run 2026-11-27-1041 remediation, uuid 3. Apply RFE-001 to RFE-004 and the small board fixes
persona: Developer
branch: main
next: Developer (3d)
depends_on: Developer (3b)
```
## Contract
- .kiro/specs/zwacs/requirements.md: R5.1, R5.6, R5.7, R8.3, R8.8, R8.20, R8.21, R8.26-R8.33, R12.6
- .kiro/specs/zwacs/design.md: Title, instructions and attract mode
- .kiro/specs/zwacs/tasks.md: Phase 5k (all three lines)
- .kiro/specs/zwacs/rfe/rfe-002-title-and-instructions.md: section 7 answers
- .kiro/steering/product.md (tone, kid-safe), tech.md, structure.md
## Files (expected; add what the work needs and list it)
- src/client/index.html (title, (i) button, popover, layout and cursor rules)
- src/client/main.ts (wiring, panel rule, attract loop)
- src/client/settings/dialog.ts (the panel rule now covers three panels) or a new module under src/client/ for the popover and attract mode, as design.md names
- the `ATTRACT_*` constants where design.md places them
- tests under tests/client/
- .kiro/specs/zwacs/tasks.md (the three Phase 5k checkboxes)
## Scope
Build exactly what R8.26-R8.33 and the design section say. Text is fixed by R8.26: title `ZWACS · Threat Level Dashboard`, popover text exactly as quoted. Do not invent other text, keys or behavior.
1. Pure logic first, tested before wiring:
   - The panel rule for three panels (dialog, drawer, popover): opening one closes the others; the R8.21 key rules while the dialog or the popover is open.
   - Popover key routing: while the popover has focus, arrows, Space and Enter never fire or move the crosshair (R8.28).
   - Attract mode as a pure state machine on the wall clock: show `ATTRACT_SHOW_MS` 10000, hide `ATTRACT_HIDE_MS` 20000, repeat; a click, tap or key ends it (the popover closes unless the input was on the popover or the (i) button); pointer movement alone is not input; 60000 ms `ATTRACT_IDLE_MS` with no input starts it again; never opens while the drawer or dialog is open (R8.31-R8.33).
   - Property-based tests (fast-check) where tasks.md 5k line 3 asks: cycle timing, end on input, restart after idle, no open while drawer or dialog is open, pointer movement is not input. Also: an outside click on the map closes the popover and fires (R8.27, R5.1); the popover text names no domain.
2. Wiring: title and (i) button at the top center, source label and replay clock directly below the title, popover at the bottom center; below the drawer in stacking order; clear of the HUD, the top-right buttons, The Fallen panel and legend at every width (R8.29). Normal cursor over the title, (i) and popover (R5.6). (i) has an accessible name, Tab reach, Enter and Space open; Esc or a second activation closes and returns focus to (i); an outside click closes without moving focus (R8.26, R8.27). No animation under reduced motion, no blinking (R8.30). Attract mode never moves focus, never counts as the first audio action, and is not a live region (R8.33). A real click on (i) still counts as a first action under R8.8.
3. Check that the title and popover read no domain or traffic data and change no statistic, score or Threat Level (R8.30).
## Out of scope
Same list as packet 3a. Also: no new key binding (RFE-002 answer 6), no change to sound, the HUD or The Fallen panel beyond keeping them clear.
## tasks.md
When each Phase 5k line is done and its tests pass, change its `[ ]` to `[x]`. Change no other line.
## Response file
Write `docs/execution/packet-developer-3c-response-99311ce6.md`, same package shape as 3a, with `tasks:` naming the lines checked.
Run `npm test`, `npm run lint` and `npm run build`, and report each. State what was not run (for example the browser layout check at several widths).
End with the stop block.

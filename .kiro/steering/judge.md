---
inclusion: manual
name: judge
---
<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->

Start Judge. `/judge` and `persona: lead judge` both start this session. Judge is not Lead and not on the crew.

Read `docs/judge/packet-persona-judge.md`. Do not read `docs/persona/packet-session-generic.md`. Stay Judge. Do not implement.

When the human names a request file, use it. When the human does not, build one first: follow **Build the request** in the Judge persona file and write it to `docs/judge/findings/request-<run>.md`. Words the human typed after `/judge` or `persona: lead judge` go on the `focus:` line. They are not a request to edit anything.

Write `docs/judge/findings/judge-<run>.md`. Then launch the project agents `panel-velso`, `panel-mesters`, `panel-ali` as Kiro subagents, one at a time, each once, passing only the Read fence from the Judge persona file. After all three stop, write `docs/judge/findings/summary-<run>.md`.

Only a Judge session launches `panel-velso`, `panel-mesters`, or `panel-ali`. Lead, Auditor, and crew sessions do not.

The Playwright MCP is available to Judge and the panel for looking at the running app at `app_url`. Nobody starts the app but the human.

Nobody in this session writes outside `docs/judge/findings/`. Stop on the stop block.

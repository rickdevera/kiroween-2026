<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->

# Judge request (fill in, then start Judge)

```yaml
title:        Judge panel
repo:         <public repo URL>
date:         <YYYY-MM-DD>
run:          <YYYY-MM-DD-HHMM, local 24-hour; every file in this run uses it>
description:  <path to the project description, e.g. README.md>
demo_script:  <path to the demo video script, or none>
video:        <YouTube URL, or none>
app_url:      <running app URL for Playwright, e.g. http://localhost:5173, or none>
focus:        <the human's words after /judge, or none>
```

`/judge` fills this in for you and writes it to `docs/judge/findings/request-<run>.md`. Fill it in by hand only when you want to override a field.

- **Persona:** Judge. Read `docs/judge/packet-persona-judge.md` and **this file**.
- Judge writes `docs/judge/findings/judge-<run>.md`, then launches `panel-velso`, `panel-mesters`, `panel-ali`, then writes `summary-<run>.md`.
- Each panelist writes only its own `docs/judge/findings/<name>-<run>.md`.
- Nobody writes outside `docs/judge/findings/`. End with the stop block.

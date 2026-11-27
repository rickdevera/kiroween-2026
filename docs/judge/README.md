<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->

# Judge panel

Personas that critique this project the way the hackathon judges will. They are outside the gated-workflow crew, like Auditor.

| Persona | Who starts it | Lens | Writes |
|---|---|---|---|
| **Judge** | The human | The brief: 30-second test, Kiro visibility, secrets, demo video | `docs/judge/findings/judge-<run>.md`, then `summary-<run>.md` |
| **panel-velso** | Judge only | Vivek Velso: a real problem, and "I wouldn't have imagined building this before Kiro" | `docs/judge/findings/velso-<run>.md` |
| **panel-mesters** | Judge only | Floor Mesters: "Scare me, then make it easy" | `docs/judge/findings/mesters-<run>.md` |
| **panel-ali** | Judge only | Sameer Ali: outlives the hackathon, makes someone's life easier | `docs/judge/findings/ali-<run>.md` |

## Rules

- Each run has one id, `<run>` = `YYYY-MM-DD-HHMM` (local, 24-hour). Every file from that run uses it, so `ls docs/judge/findings` sorts runs in order and groups each run's files.

- The human starts **Judge**. Lead, Auditor, and crew personas do not.
- Only Judge launches a panelist. Lead, crew, and the human do not.
- Personas do not cross. Each stays itself. A panelist launches nobody.
- Each persona writes its own findings file. Judge never edits a panelist's file. After the panel finishes, Judge writes a separate `summary-<run>.md`: scores, blockers, shared findings, and single-lens findings, each numbered `J1`, `J2`, and so on. **Start with the summary.**
- The summary is findings only. Every item stands on its own (found, where, raised by, evidence, suggested by), so you can copy the ones you pick into your own Kiro prompt or handoff. It does not address Kiro, give instructions, or tell anyone to build. You choose the items, the files, and the prompt.
- Personas read the repo. They write only under `docs/judge/findings/`. The rest of the repo is out of scope.
- Findings are a **stash**. They are not a packet, a lock, or a patch. The human decides what to act on.

## Playwright

All four personas can use the Playwright MCP to look at the running app. Start the app yourself first (see `docs/getting-started.md`, demo mode is a good fit). Judge sets `app_url` to `http://localhost:5173` when it loads, or `none` when it does not. Personas look and click only. Screenshots land in `docs/judge/findings/screenshots/`.

## Start

In a new Kiro chat, type either of these:

```
/judge present to the panel and provide feedback
persona: lead judge present to the panel and provide feedback
```

1. Judge builds the request from the repo and writes it to `docs/judge/findings/request-<run>.md`. Anything after the start phrase goes on the `focus:` line. To override a field, fill in `templates/judge-request.md` yourself and name that file instead.
2. Judge writes `judge-<run>.md`, then launches `panel-velso`, `panel-mesters`, and `panel-ali`, one at a time, then writes `summary-<run>.md`.
3. Check `git status`. Only files under `docs/judge/findings/` should be new or changed.

`/judge` is the manual steering file `.kiro/steering/judge.md`. `persona: lead judge` is picked up by the always-on `.kiro/steering/judge-trigger.md`. "Lead judge" starts Judge, not Lead.

<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# Developer packet (3b)
```yaml
kit: gated-workflow
version: 0.1.74
uuid: 99311ce6-294f-4afb-a3ac-447b7d08ff63
title: Judge run 2026-11-27-1041 remediation, uuid 3. Apply RFE-001 to RFE-004 and the small board fixes
persona: Developer
branch: main
next: Developer (3c)
depends_on: Developer (3a)
```
## Contract
- .kiro/specs/zwacs/requirements.md: R2.1, R2.2, R2.5, R2.7, R2.8 (R1.5 privacy)
- .kiro/specs/zwacs/design.md: Components (Demo source), Replay speed
- .kiro/specs/zwacs/tasks.md: Phase 5g, the open line "Remove `DEMO_MODE` and the DEMO label ..."
- .kiro/specs/zwacs/rfe/rfe-004-single-replay-mode.md: section 7 answers 1 to 5
- .kiro/steering/tech.md (Environment variables), product.md (Replay label), structure.md
## Files (expected; add what the work needs and list it)
- src/server/index.ts, src/server/stream/eventStream.ts, src/server/demo/source.ts (comments only), src/server/demo/replay.ts (comments only)
- src/client/board/stream.ts, src/client/main.ts, src/client/status/replayClock.ts (comments)
- .env.example
- tests under tests/server/ and tests/client/board/
- .kiro/specs/zwacs/tasks.md (that one checkbox)
## Scope
Tests first; see them fail.
1. Source rule (R2.1), picked once at startup: `REPLAY_FILE` set, replay that file; else `PIHOLE_URL` set, live; else replay `DEFAULT_DEMO_DATASET_PATH`; when that file is missing or unreadable, the synthetic `DemoSource`. Extract the choice into a pure function (inputs: the two env values and whether the dataset loaded) and test every branch. Tests use fixtures built in the test, never `data/demo-dataset.json` or `data/capture/`.
2. Remove `DEMO_MODE` from `src/server/index.ts`. No other env var changes.
3. Mode values are `"live"` and `"replay"` only, on the server (`eventStream.ts`) and the client (`board/stream.ts`). The bundled dataset and the synthetic fallback send `"replay"`. Speed is sent for file replays (bundled dataset and capture file) and omitted for live and for the synthetic generator (R2.7). `modeLabel` returns `REPLAY`, or `REPLAY <n>x` above 1, for replay, and null for live (R2.2). Tests: no input yields "DEMO MODE"; a `"demo"` mode in a message is rejected or treated as invalid, as the parser treats any unknown mode.
4. Server log lines: the `[demo]` tag becomes `[replay]`, and the "Starting in DEMO MODE" line becomes a replay line that names the source (bundled dataset or synthetic fallback). Keep the existing one-line replay summary format.
5. `.env.example`: comment out `PIHOLE_URL` with a one-line note that leaving it unset replays the bundled dataset; remove the `DEMO_MODE` line; fix the `REPLAY_FILE` comment ("overrides Pi-hole"). No real host, password or domain.
6. Keep the code names `src/server/demo/`, `DemoSource`, `DEFAULT_DEMO_DATASET_PATH`, `DATASET_CLIENT` (RFE-004 answer 3). Update comments that describe demo mode or the DEMO MODE label.
7. Check: `git grep -n -E 'DEMO_MODE|DEMO MODE|"demo"' -- src tests .env.example` returns only `DATASET_CLIENT = "demo"` and test lines that assert "demo" is rejected.
Also start the server once with no `.env` values for `PIHOLE_URL` and `REPLAY_FILE` (for example `env -u PIHOLE_URL -u REPLAY_FILE REPLAY_SPEED=20 npx tsx src/server/index.ts`) and quote the startup lines, then stop it. Do not set `REPLAY_FILE` to anything under `data/capture/`.
## Out of scope
Same list as packet 3a. Also: R2.6, R2.13 and the dataset build script; the handoff file.
## tasks.md
When the Phase 5g line named above is done and its tests pass, change its `[ ]` to `[x]`. Change no other line.
## Response file
Write `docs/execution/packet-developer-3b-response-99311ce6.md`, same package shape as 3a, with `tasks:` naming the line checked.
Run `npm test`, `npm run lint` and `npm run build`, and report each.
End with the stop block.

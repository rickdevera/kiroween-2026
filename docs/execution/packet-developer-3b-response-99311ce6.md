<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# Developer response (3b)
```yaml
kit: gated-workflow
version: 0.1.74
uuid: 99311ce6-294f-4afb-a3ac-447b7d08ff63
packet: docs/execution/packet-developer-3b-99311ce6.md
persona: Developer
```

```
package:
  about: Packet 3b asked for RFE-004 in code, tests and .env.example. The server now picks its source once through a pure selectSource (REPLAY_FILE, else PIHOLE_URL live, else the bundled dataset, else the synthetic fallback), DEMO_MODE is gone, mode values are "live" and "replay" only on server and client, and the board label is REPLAY or "REPLAY <n>x" for every replay and none for live.
  comments:
    files:
      - src/server/demo/select.ts (new)
      - src/server/index.ts
      - src/server/stream/eventStream.ts
      - src/server/demo/source.ts (comments only)
      - src/server/demo/replay.ts (comments only)
      - src/client/board/stream.ts
      - src/client/main.ts (comment only)
      - src/client/status/replayClock.ts (comment only)
      - src/client/index.html (CSS comment only, "shown for demo and replay")
      - .env.example
      - tests/server/demo/select.test.ts (new)
      - tests/server/stream/eventStream.test.ts
      - tests/server/stream/speedPayload.test.ts
      - tests/server/demo/replaySpeed.test.ts
      - tests/client/board/stream.test.ts
      - tests/client/insights/insights.test.ts
      - tests/client/status/clock.test.ts
      - tests/client/status/replayClock.test.ts
      - .kiro/specs/zwacs/tasks.md (one checkbox)
      - docs/execution/packet-developer-3b-response-99311ce6.md
    tasks: .kiro/specs/zwacs/tasks.md:84, Phase 5g, "Remove `DEMO_MODE` and the DEMO label ..." changed [ ] to [x]. No other line changed.
    notes:
      - src/server/demo/select.ts exports selectSource({ replayFile, piholeUrl, datasetLoaded }) -> "file" | "live" | "dataset" | "synthetic", sourceMode(kind) ("live" only for live, else "replay") and sourceSendsSpeed(kind) (true for "file" and "dataset"). An empty string counts as unset, so `PIHOLE_URL= npm run dev:server` replays the bundled dataset (RFE-004 answer 5).
      - src/server/index.ts loads data/demo-dataset.json only when REPLAY_FILE and PIHOLE_URL are both unset, passes "loaded or not" to selectSource, and branches on the result. The unreadable-REPLAY_FILE exit, the live branch and the auth-failure exit are unchanged.
      - Log lines: the [demo] tag is now [replay]. "[server] Starting in DEMO MODE — no Pi-hole configured." became "[replay] Starting replay of the bundled dataset; no Pi-hole configured." or, for the fallback, "[replay] Starting replay of the synthetic fallback; no Pi-hole configured and no usable dataset at <path>." The one-line replay summary format (replayLine) is unchanged.
      - modeLabel returns null for any mode other than "replay", so it cannot produce DEMO MODE. parseStreamMessage rejects mode "demo" through the MODES list, as for any unknown mode.
      - Code names kept per RFE-004 answer 3: src/server/demo/, DemoSource, DEFAULT_DEMO_DATASET_PATH, DATASET_CLIENT, and the isDemoMode field (source.ts is comments only in this packet; its comment no longer cites a DEMO MODE label).
      - To meet the scope 7 grep, test fixtures that used client "demo" now use "c", and the replaySpeed dataset expectation uses the DATASET_CLIENT constant instead of the literal. These are client values, not modes; no behavior changed.
      - .env.example: PIHOLE_URL is commented out with "Leave unset to replay the bundled dataset.", the DEMO_MODE comment and line are removed, and the REPLAY_FILE comment reads "overrides Pi-hole". The placeholder `http://pi.hole` and `your-app-password-here` were already there; no real host, password or domain was added.
      - Prettier reformatted only the new tests/server/demo/select.test.ts; every other changed file was already Prettier-clean.
  ran:
    - Read docs/persona/packet-session-generic.md, docs/persona/packet-persona-developer.md, docs/execution/packet-developer-3b-99311ce6.md, docs/execution/packet-developer-3a-99311ce6.md and its response, .kiro/specs/zwacs/rfe/rfe-004-single-replay-mode.md, src/server/index.ts, src/server/stream/eventStream.ts, src/client/board/stream.ts and the affected tests
    - git grep -n -i demo -- src tests .env.example (baseline)
    - Wrote tests/server/demo/select.test.ts; changed tests/client/board/stream.test.ts (REPLAY cases, "demo" rejected, no-DEMO property), eventStream.test.ts and speedPayload.test.ts ("demo" -> "replay"); changed "demo" client fixtures in replaySpeed, insights, clock and replayClock tests
    - npx vitest run tests/server/demo/select.test.ts tests/client/board/stream.test.ts tests/server/stream (select.test.ts failed to load, select.js missing; stream.test.ts failed on a brace I misplaced, fixed)
    - npx vitest run tests/client/board/stream.test.ts (2 failed as expected: "demo" mode still parsed, and modeLabel("demo") returned DEMO MODE; 8 passed)
    - Wrote src/server/demo/select.ts; edited src/server/index.ts, eventStream.ts, board/stream.ts and the comments in source.ts, replay.ts, main.ts, replayClock.ts and index.html; edited .env.example
    - git grep -n -E 'DEMO_MODE|DEMO MODE|"demo"' -- src tests .env.example
    - npx prettier --write on the 16 changed .ts files (only select.test.ts changed)
    - npm test
    - npm run lint
    - npm run build
    - env -u PIHOLE_URL -u REPLAY_FILE REPLAY_SPEED=20 PORT=3917 npx tsx src/server/index.ts (in the background, output to /tmp/zwacs-3b.log); curl http://localhost:3917/health; curl -N --max-time 3 http://localhost:3917/events; pkill -f 'tsx src/server/index.ts'. PORT=3917 was added so the run could not clash with a dev server on 3000.
    - Edited .kiro/specs/zwacs/tasks.md line 84 [ ] -> [x]; git diff --stat .kiro/specs/zwacs/tasks.md (1 line)
    - Final git grep -n -E 'DEMO_MODE|DEMO MODE|"demo"' -- src tests .env.example
    - Not run: the synthetic fallback branch at startup. It needs data/demo-dataset.json missing or unreadable, and writing or moving that file is out of scope. The branch is covered by selectSource tests and by the speedPayload test of DemoSource tagged "replay" with no speed.
    - Not run: a browser check of the REPLAY label; live mode against a real Pi-hole; npm run dev:server with .env.
  result: npm test passed 493 of 493 tests in 52 files. npm run lint exited 0 with no findings. npm run build (tsc plus vite build) exited 0. The final git grep returned src/server/demo/replay.ts:65 `DATASET_CLIENT = "demo"` and tests/client/board/stream.test.ts lines 69, 70, 72 and 92, which all assert that "demo" is rejected or gives no DEMO label; nothing else. The server run printed, in order, "[mapper] Loaded 2019 origin entries from .../data/origins.json", "[replay] Starting replay of the bundled dataset; no Pi-hole configured.", "[replay] Replaying .../data/demo-dataset.json: 129567 events at 20x, start 0 ms, no gap cap, looping.", "[stream] HTTP server listening on port 3917", then 146 "[replay] {...}" event lines in about 4 seconds. /health returned {"ok":true}; /events payloads carried "mode":"replay","speed":20. The process was stopped.
  recommendation: Before approving, open the board with `PIHOLE_URL= REPLAY_FILE= REPLAY_SPEED=20 npm run dev:server` (empty values, because dev:server loads .env and .env does not override a variable that is already set) and `npm run dev:client` and confirm it shows "REPLAY 20x" and never DEMO MODE. A local .env that still sets PIHOLE_URL or DEMO_MODE=true now starts live; DEMO_MODE is ignored. README.md, docs/*.md, MANPAGES.md and CHANGELOG.md still describe demo mode and DEMO_MODE (RFE-004 section 6); they belong to Technical Writer after close.
```

```
blocked: none
outcome: continue
desired outcome: Lead launches the next persona. This session is finished. You stay in the Lead session.
```

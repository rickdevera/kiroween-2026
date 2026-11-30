<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->

# Release notes

## 0.1.0 (Kiroween 2026 submission)

ZWACS is a Pi-hole companion that shows blocked DNS queries on a green-phosphor command-center board. Blocked queries launch as zombies from their tracker company's home country toward your house, and you can shoot them down. The per-uuid history is in [CHANGELOG.md](CHANGELOG.md).

What this release does:

- Reads live queries from a Pi-hole v6 instance. The app password stays on the backend.
- Runs with no Pi-hole. With `REPLAY_FILE` and `PIHOLE_URL` both unset, it replays the bundled sanitized dataset `data/demo-dataset.json`. Every replay is labelled **REPLAY**, with the speed beside it above 1 (for example **REPLAY 20x**).
- Maps each blocked domain to an origin with a local dataset. Queried domains never go to an external service.
- Shows the title `ZWACS · Threat Level Dashboard`, an (i) instructions popover and attract mode.
- Lets you fire by click, tap or keyboard. Auto-defense is off by default.
- Shows a Threat Level HUD, the Pi-hole totals, your hits, the Whacked! panel with a hit count for each zombie face and Confirmed hits, and an Insights drawer.
- Synthesizes all sound in the browser. Offers reduced motion, high contrast and a Halloween mode.
- MIT license.

Setup and run steps are in [README.md](README.md) and [CONTRIBUTING.md](CONTRIBUTING.md). How the project was built with Kiro is in [docs/kiro-write-up.md](docs/kiro-write-up.md).

## Known limitations

- A dropped event stream is silent in the browser. The `EventSource` in `src/client/main.ts` has no `onerror` handler, so when the stream drops, the board goes quiet with no message.
- When the board fails to start, the error ("board failed to start") goes to the browser console only. Nothing shows on the page.
- When there is no traffic yet, the Insights text reads "No zombies yet. All quiet." (`src/client/insights/insights.ts`). It does not say that zombies appear as Pi-hole blocks queries.

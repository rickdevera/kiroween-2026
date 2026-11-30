<!--
Copyright (c) 2026 Richard Devera
SPDX-License-Identifier: MIT
-->

# ZWACS runbook

Part 1 is how to run and test the board. Part 2 is the release workflow for one uuid, as the human runs it.

Commands run from the repo folder. Each backend command uses its own terminal. For setup (`npm install`, `npm run build:dataset`, `.env`), see [getting-started.md](getting-started.md). For every script, see [MANPAGES.md](../MANPAGES.md).

## Part 1: Run and test the board

### Start the board

Every source uses the same two processes:

```bash
# Terminal 1: backend
npm run dev:server

# Terminal 2: frontend
npm run dev:client
```

Open the URL Vite prints, typically `http://localhost:5173`. The backend picks one source at startup:

| Source | How to pick it | Board label | Backend line |
|---|---|---|---|
| Capture file | `REPLAY_FILE=<capture file>` | REPLAY | `[replay] Replaying <file>: <count> events at <speed>x, ...` |
| Live | `PIHOLE_URL` and `PIHOLE_PASSWORD` set, no `REPLAY_FILE` | none | `[server] Pi-hole auth OK. Starting poll loop.` |
| Bundled dataset | `REPLAY_FILE` and `PIHOLE_URL` both unset or empty | REPLAY | `[replay] Starting replay of the bundled dataset; no Pi-hole configured.`, then `[replay] Replaying <path>/data/demo-dataset.json: <count> events at <speed>x, ...` |
| Synthetic fallback | As for the bundled dataset, when `data/demo-dataset.json` is missing or cannot be read | REPLAY | `[replay] Starting replay of the synthetic fallback; no Pi-hole configured and no usable dataset at <path>.` |

`PIHOLE_URL` is commented out in `.env.example`, so a fresh `.env` replays the bundled dataset.

```bash
# The bundled sanitized dataset. The empty values win over PIHOLE_URL or REPLAY_FILE in .env.
PIHOLE_URL= REPLAY_FILE= npm run dev:server

# A local capture file you choose
REPLAY_FILE=<capture file> npm run dev:server

# Live Pi-hole v6
PIHOLE_URL=http://pi.hole PIHOLE_PASSWORD=your-app-password-here npm run dev:server
```

Variables on the command line take precedence over `.env`. To replay the bundled dataset when `.env` sets `PIHOLE_URL`, run `PIHOLE_URL= npm run dev:server` or comment the line out. Every replay loops until you stop the backend.

### Replay settings

The bundled dataset and a capture file read three settings. Live and the synthetic fallback ignore them.

| Variable | What it does |
|---|---|
| `REPLAY_SPEED` | Replay speed multiplier. Default `1`, range `0.1` to `200`. An invalid value logs one line and uses `1` |
| `REPLAY_MAX_GAP_MS` | Cap on the wait between events, applied before speed. Unset means no cap |
| `REPLAY_START_MS` | Start offset into the capture, in ms. Unset means `0` |

The backend's replay line shows what is in effect, for example `... at 20x, start 0 ms, gap cap 5000 ms, looping.` Speed changes only when zombies appear. Totals, block rate and the Threat Level use the original event times.

### Start at a date

```bash
npm run -s replay:start -- <date> [<file>]
```

`<date>` is ISO 8601, such as `YYYY-MM-DDTHH:MM`, inside the file's range. With no zone it is local time. `<file>` defaults to `data/demo-dataset.json`. For a capture replay, pass the `REPLAY_FILE` path. The script prints only the number on stdout. `-s` keeps npm's own lines out of it.

The formula: `REPLAY_START_MS` = target epoch ms minus the dataset `startTime`, or minus the earliest capture record time for a capture file.

```bash
REPLAY_START_MS=$(npm run -s replay:start -- <date>)
export REPLAY_START_MS
PIHOLE_URL= REPLAY_FILE= REPLAY_SPEED=20 npm run dev:server
```

A date that cannot be parsed, a date outside the file's range, or a missing file prints one `[replay:start]` line on stderr and exits with status 1. `REPLAY_START_MS` is then empty, and an empty value means 0.

### Quiet gaps in a capture

A capture can have a long stretch with no queries. Without a cap, replay waits through all of it: a 10 h gap is 10 h at 1x, and 3 minutes even at 200x. Set `REPLAY_MAX_GAP_MS` to cut every wait down to that value:

```bash
REPLAY_FILE=<capture file> REPLAY_SPEED=20 REPLAY_MAX_GAP_MS=5000 npm run dev:server
```

Event times do not change. The replay clock jumps across the gap, and totals and the Threat Level stay as they would be without the cap.

### What to look at on the board

- **Title.** `ZWACS · Threat Level Dashboard` sits at the top center, followed by an (i) button. The REPLAY label and the replay clock sit directly below the title. On a narrow window the title drops below the HUD and the top-right buttons instead of overlapping them.
- **Instructions popover.** (i) opens it at the bottom center by click, Enter or Space, and keeps focus. Esc or a second activation of (i) closes it and puts focus on (i). A click outside closes it without moving focus, and a click on the map that closes it also fires. While it is open, `i` and `s` open their panel and close it, and `h` toggles Halloween mode. At most one of the drawer, the settings dialog and the popover is open at a time.
- **Attract mode.** From page load, the popover shows for 10 s, hides for 20 s, and repeats, in live and replay. A click, tap or key press ends it and closes the popover, unless that input was on the popover or (i). Pointer movement does not count. After 60 s with no click, tap or key press, it starts again. It never moves focus, never starts audio, and never opens the popover while the drawer or dialog is open.
- **Replay clock.** In every file replay, a line under the REPLAY label shows the local date and time of the latest event (`YYYY-MM-DD HH:MM:SS`). It changes at most once per second and goes back to the capture's own date after a loop. It is hidden in live mode and for synthetic zombies.
- **Speed in the label.** Above 1x, the label reads `REPLAY 20x`.
- **Auto-defense.** Off by default in a browser with no stored choice. The settings dialog turns it on, and a stored choice wins on reload. With it off, zombies still detonate in the perimeter band.
- **Your hits.** The board line `Your hits <n>` counts zombies you shot. It is separate from Confirmed hits in the Whacked! panel.
- **Halloween mode.** On by default. `h` switches it. `?halloween=0` or `?halloween=1` in the URL sets it and wins over a stored choice. The settings dialog has the same switch. With it on, missiles are candy corn, allowed traffic shows as pumpkin buckets, and the Whacked! panel and legend show. With it off, the board uses the original look.
- **Settings dialog.** The gear button or `s` opens it. Esc closes it and puts focus back on the gear. While it is open, keys act on the dialog only: Space fires nothing and the crosshair does not move. The mute button stays on the main screen beside the gear.
- **Threat Level label and pulse.** The HUD reads `Threat Level n: LABEL`. It pulses at Threat Level 2 and 1, and not under reduced motion. A level change is announced once, with no prefix.
- **Favicon.** The browser tab shows the zombie-head icon.
- **The Whacked! panel and legend.** Halloween mode only. The panel sits at the left edge, centered between the HUD and the legend, and hides on a small window or when that space is too short. From top to bottom it shows the title "Whacked!", a 2-column grid with one cell per zombie face, and the Confirmed hits count. Each cell shows its face and a 3-digit hit count. The count starts at `000`, goes up by 1 when the explosion of a zombie with that face finishes, and shows `000` after `999`. A cell whose count changes flashes briefly, never under reduced motion. Confirmed hits does not roll over. With Halloween mode off, the panel hides and the counts keep going. The panel never overlaps the HUD, the top-right buttons, the drawer, the title, the popover or the legend. The legend stays lower left with no box: the bucket is "Halloween bag (query)" and the candy corn is "Candy-corn (missile)".

### Regression checklist

These are the checks from the `regression:` line of `docs/execution/packet-git-99311ce6.md`.

1. Open the four `docs/execution/packet-developer-3?-response-99311ce6.md` files (3a, 3b, 3c, 3d) and compare each `ran` to the contract.
2. Run the checks. All three must pass:

   ```bash
   npm test
   npm run lint
   npm run build
   ```

3. Run the greps for the old alert-level term and the old demo-mode variable and label. Each must print nothing. The brackets match the same text and keep this file free of the old names:

   ```bash
   git grep -i 'def[c]on' -- src tests
   git grep -E 'DEMO[_ ]MODE' -- src tests .env.example
   ```

4. Replay the bundled dataset, with `PIHOLE_URL` and `REPLAY_FILE` unset:

   ```bash
   # Terminal 1
   PIHOLE_URL= REPLAY_FILE= npm run dev:server
   # Terminal 2
   npm run dev:client
   ```

   Check: the board shows **REPLAY**, and the backend prints a `[replay]` startup line. Stop the backend and start it again with `PIHOLE_URL= REPLAY_FILE= REPLAY_SPEED=20 npm run dev:server`. Check: the label reads **REPLAY 20x**.
5. Replay a capture file you choose:

   ```bash
   REPLAY_FILE=<capture file> npm run dev:server
   ```

   Check: the same **REPLAY** label.
6. HUD. Check: it reads `Threat Level n: LABEL`.
7. Title. Check: `ZWACS · Threat Level Dashboard` with its (i) button sits at the top center, with the label and replay clock below it.
8. Attract mode. Reload the page. Check: the instructions popover shows for 10 s, hides for 20 s, and repeats. A click or key press ends it. After 60 s with no click, tap or key press, it comes back.
9. (i) and the popover (R8.26, R8.27). Check:
   - (i) opens the popover by click, Enter or Space.
   - Esc closes it and puts focus on (i). A second click on (i) closes it.
   - A map click while the popover is open closes it and fires.
   - The drawer, the settings dialog and the popover never open together.
10. Auto-defense. Open the board in a fresh browser profile (for example a private window). Check: the HUD reads Auto-defense OFF, and zombies still detonate in the perimeter band.
11. Score line. Check: the board reads `Your hits` beside `Confirmed hits`.
12. Favicon. Check: the tab shows the icon, and the browser console shows no favicon 404.
13. Package description. Check: it names no trademark:

    ```bash
    grep '"description"' package.json
    ```

## Part 2: Release workflow for a uuid

These are the steps the human takes after the Developer work for a uuid is clean. Each phrase is typed by the human as their own line in the Lead session. Run approval also stays in the Lead session. Do not open a subagent view to approve.

1. **Regression.** Open the Developer response files Lead names and compare `ran` to the contract. Run the `regression:` line on the Git packet's `human steps` (for this uuid, the checklist above). That test is the acceptance. A persona's `result` is not.
2. **`approve git commit`.** Say it in the Lead session after the regression. Lead launches Git. Git commits the files on the Git packet and writes its response with the sha and `pushed: no`. Without the phrase, nothing is committed.
3. **Push.** Run the `push:` line from the Git packet. For this uuid:

   ```bash
   git push origin main
   ```

   Lead prints this command once, after the commit is recorded. After the push, Lead writes `Human pushed <sha> → origin/main` on the Git response and removes `pushed: no`.
4. **CI and deploy.** Run the `ci:` and `deploy:` lines from the Git packet, if they are not `none`. For this uuid both are `none`. Before the next step, any file that can affect a production release must be safely closed.
5. **`close uuid`.** Say it in the Lead session after the push and deploy. Lead writes `Human close: <uuid>` on the Lead packet, then launches, in order:
   1. **Technical Writer**, who updates the docs on its packet's `docs:` line.
   2. **Librarian**, who records the close in `docs/execution/packet-index.md`.
   3. **The packet-record Git**, which commits the packets and pushes them to the repo. It does not wait for `approve git commit`. Its response stays on the machine.

   When that Git response is clean, Lead ends with `outcome: complete`: the packets are on the repo.

If a persona stops with `outcome: hold`, answer its questions in the Lead session. The next persona stays unlaunched until you do.

<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->

# ZWACS

A Pi-hole companion that shows your home network's blocked DNS queries on a green-phosphor command-center big board. Blocked queries launch as zombies from their tracker company's home country toward your house. Shoot them down.

- New here? Start with [docs/getting-started.md](docs/getting-started.md).
- How it works inside: [docs/architecture.md](docs/architecture.md).

## Install

**Prerequisites**

- Node.js 20 or later
- npm 10 or later
- A Pi-hole v6 instance (optional. Without one, the app replays the bundled dataset)

**Steps**

```bash
git clone <repo-url>
cd kiroween-2026
npm install
```

**Build dataset** (required before first run)

The origin mapper needs a local dataset of tracker-company locations. Build it once after cloning:

```bash
npm run build:dataset
```

This downloads the DuckDuckGo Tracker Radar entity map, joins it with the bundled company table in `data/company-countries.json`, and writes `data/origins.json`. Re-run it any time you want a fresher dataset. The file is excluded from version control (`data/origins.json` is in `.gitignore`).

When the backend starts, it prints one line with the number of origin entries it loaded and the path. If the dataset is missing or empty, the line is a warning instead, and unknown domains use fallback points on the map.

## Run (local, against a real Pi-hole)

1. Copy the example environment file and fill in your Pi-hole details:

   ```bash
   cp .env.example .env
   ```

2. Edit `.env`. `PIHOLE_URL` is commented out in `.env.example`, so remove the `#` in front of it:

   | Variable | Description |
   |---|---|
   | `PIHOLE_URL` | Base URL of your Pi-hole v6 instance, no trailing slash (e.g. `http://pi.hole` or `http://192.168.1.2`) |
   | `PIHOLE_PASSWORD` | App password from Pi-hole **Settings → API → App password** |
   | `PORT` | Backend port (default `3000`) |

   Leave `REPLAY_FILE` commented out. When it is set, it wins over `PIHOLE_URL`.

3. Start the backend and frontend in two terminals:

   ```bash
   # Terminal 1 — backend
   npm run dev:server

   # Terminal 2 — frontend
   npm run dev:client
   ```

4. Open the URL printed by the frontend dev server (typically `http://localhost:5173`).

The backend authenticates with Pi-hole using your app password. The password is never sent to the browser. The board shows no source label in live mode.

## Which source runs

The backend picks one source when it starts:

1. `REPLAY_FILE` is set: replay that capture file.
2. Otherwise, `PIHOLE_URL` is set: live queries from Pi-hole.
3. Otherwise: replay the bundled sanitized dataset, `data/demo-dataset.json`. If that file is missing or cannot be read, the backend replays synthetic zombies instead.

Every replay, including the synthetic one, labels the board **REPLAY**. Live mode has no label.

## Run (replay the bundled dataset)

No Pi-hole required. The app replays the bundled sanitized dataset, `data/demo-dataset.json`, and labels the board **REPLAY**. A replay clock under the label shows the local date and time of the latest event. The dataset keeps the capture's real timing and block rate, but holds no real allowed domain and no client or device name. The replay loops until you stop it.

```bash
cp .env.example .env
```

`PIHOLE_URL` and `REPLAY_FILE` are both commented out in `.env.example`, so a fresh `.env` replays the bundled dataset. Start both processes:

```bash
# Terminal 1 — backend
npm run dev:server

# Terminal 2 — frontend
npm run dev:client
```

Open `http://localhost:5173`. The backend logs `[replay] Starting replay of the bundled dataset; no Pi-hole configured.`

If your `.env` sets `PIHOLE_URL`, either comment that line out, or start the backend with the variable set to empty for one run:

```bash
PIHOLE_URL= npm run dev:server
```

## Run (replay a capture file)

No Pi-hole required. The app plays back a local capture file, such as one recorded in live mode with `CAPTURE_MODE=true`, and labels the board **REPLAY**.

Set `REPLAY_FILE` in `.env` to the path of a capture file you choose:

```
REPLAY_FILE=<capture file>
```

Then start both processes as above. `REPLAY_FILE` wins over `PIHOLE_URL`. Replay never records a new capture. If the file cannot be read, the backend prints an error and exits. The replay loops, and the same replay clock shows under the **REPLAY** label.

## Replay speed, gaps and start time

Every file replay, the bundled dataset or a capture file, reads three settings:

- `REPLAY_SPEED` plays faster or slower (0.1 to 200). Above 1, the label shows it, for example **REPLAY 20x**. Totals, block rate and the Threat Level use the original event times, so they do not change with speed. Synthetic zombies carry no speed.
- `REPLAY_MAX_GAP_MS` caps the wait between events. Use it for long quiet stretches in a capture, such as a night with no traffic. Event times do not change; the replay clock jumps ahead.
- `REPLAY_START_MS` starts that many ms into the capture. To start at a date, let the `replay:start` script work out the offset:

  ```bash
  REPLAY_START_MS=$(npm run -s replay:start -- <date>)
  export REPLAY_START_MS
  REPLAY_SPEED=20 REPLAY_MAX_GAP_MS=5000 npm run dev:server
  ```

  The usage is `npm run replay:start -- <date> [<file>]`. `<date>` is ISO 8601, such as `YYYY-MM-DDTHH:MM`, inside the replayed file's range. `<file>` defaults to `data/demo-dataset.json`; for a capture replay, pass the `REPLAY_FILE` path. The offset is the target epoch ms minus the dataset's `startTime`, or minus the earliest capture record time for a capture file. A date with no zone is local time.

Details: [docs/getting-started.md](docs/getting-started.md#replay-speed-gaps-and-start-time). For a run-and-test checklist, see [docs/runbook.md](docs/runbook.md).

## On the board

- **Title.** `ZWACS · Threat Level Dashboard` sits at the top center, with an (i) button after it. The source label (**REPLAY**, or none in live mode) and the replay clock sit directly below the title.
- **Instructions.** Click (i), or Tab to it and press Enter or Space, to open a short how-to-play popover at the bottom center. Press Esc or activate (i) again to close it and put focus back on (i). A click outside the popover closes it, and a click on the map also fires as usual.
- **Attract mode.** When the page loads, the popover shows for 10 s, hides for 20 s, and repeats while the board keeps running. Any click, tap or key press ends it; pointer movement alone does not. After 60 s with no click, tap or key press, it starts again. It never opens the popover while the drawer or the settings dialog is open.
- **HUD.** The corner HUD reads `Threat Level n: LABEL`, from `Threat Level 5: CALM` to `Threat Level 1: CRITICAL`. The board line `Your hits <n>` counts the zombies you shot. It is separate from the Confirmed hits count in the Whacked! panel.
- **Auto-defense.** Off by default. Turn it on in the settings dialog (gear or `s`); the choice is remembered. With it off, zombies still detonate in the perimeter band before they reach the house.

## Environment variables

All of these except the three `REPLAY_SPEED`, `REPLAY_MAX_GAP_MS` and `REPLAY_START_MS` rows are in `.env.example`. Set those three in `.env` or on the command line.

| Variable | Description |
|---|---|
| `PIHOLE_URL` | Base URL of your Pi-hole v6 instance. Commented out in `.env.example`. When it and `REPLAY_FILE` are both unset or empty, the bundled `data/demo-dataset.json` is replayed |
| `PIHOLE_PASSWORD` | Pi-hole app password. Stays on the backend |
| `PORT` | Backend port. Default `3000` |
| `CAPTURE_MODE` | `true` records live queries to `data/capture/capture.jsonl`. Live mode only |
| `REPLAY_FILE` | Path to a local capture file to replay. Wins over `PIHOLE_URL`. No default |
| `ORIGINS_FILE` | Path to the origin dataset. Optional. Default `data/origins.json` at the repo root |
| `REPLAY_SPEED` | Replay speed multiplier. Default `1`, range `0.1` to `200`. An invalid value logs one line and uses `1` |
| `REPLAY_MAX_GAP_MS` | Cap on the wait between events, applied before speed. Unset means no cap |
| `REPLAY_START_MS` | Start offset into the capture, in ms. Unset means `0` |

## npm scripts

Manual pages: every script in `package.json` has a full entry in [MANPAGES.md](MANPAGES.md#manual-pages).

- [`dev:server`](MANPAGES.md#devserver): start the backend
- [`dev:client`](MANPAGES.md#devclient): start the frontend dev server
- [`build`](MANPAGES.md#build): compile the backend and bundle the frontend
- [`build:dataset`](MANPAGES.md#builddataset): build `data/origins.json`
- [`build:demo-dataset`](MANPAGES.md#builddemo-dataset): build `data/demo-dataset.json` from a capture file
- [`replay:start`](MANPAGES.md#replaystart): print the `REPLAY_START_MS` offset for a date
- [`capture:summary`](MANPAGES.md#capturesummary): print statistics for a capture file
- [`capture:backfill`](MANPAGES.md#capturebackfill): pull Pi-hole query history into the capture file
- [`test`](MANPAGES.md#test): run the tests once
- [`test:watch`](MANPAGES.md#testwatch): run the tests in watch mode
- [`lint`](MANPAGES.md#lint): lint `src` and `tests`
- [`format`](MANPAGES.md#format): format `src` and `tests`

## Privacy

Queried domains never go to an external service. The origin mapper is a local lookup with no network calls, and the Pi-hole password never leaves the backend. Capture files stay on your machine and are gitignored. See [docs/architecture.md](docs/architecture.md) for details.

## Built with Kiro

ZWACS was built with Kiro for Kiroween 2026. The spec in `.kiro/specs/zwacs/` (EARS requirements, design, tasks and RFEs) is the contract for every change. Steering files in `.kiro/steering/` hold the stack, privacy and license rules. A hook in `.kiro/hooks/` blocks any agent commit until the human types `approve git commit`. A crew of Kiro agents (Developer, Git, Technical Writer, Librarian and others) works from packets in `docs/execution/`. Property-based tests with fast-check check the spec's invariants.

- How Kiro was used, with an end-to-end example: [docs/kiro-write-up.md](docs/kiro-write-up.md)
- Setup, checks and the Kiro workflow for contributors: [CONTRIBUTING.md](CONTRIBUTING.md)
- Current release and known limitations: [RELEASE_NOTES.md](RELEASE_NOTES.md)

## Credits

- City coordinates: GeoNames (geonames.org), CC BY 4.0

## License

MIT — see [LICENSE](LICENSE).

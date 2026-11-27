<!--
Copyright (c) 2025 Richard Devera. All rights reserved.
This file is part of kiroween-2026, a proprietary software product.
Unauthorized copying, distribution, or modification is strictly prohibited.
-->

# ZWACS

A Pi-hole companion that shows your home network's blocked DNS queries on a green-phosphor command-center big board. Blocked queries launch as zombies from their tracker company's home country toward your house. Shoot them down.

- New here? Start with [docs/getting-started.md](docs/getting-started.md).
- How it works inside: [docs/architecture.md](docs/architecture.md).

## Install

**Prerequisites**

- Node.js 20 or later
- npm 10 or later
- A Pi-hole v6 instance (optional. The app runs in demo mode without one)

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

2. Edit `.env`:

   | Variable | Description |
   |---|---|
   | `PIHOLE_URL` | Base URL of your Pi-hole v6 instance, no trailing slash (e.g. `http://pi.hole` or `http://192.168.1.2`) |
   | `PIHOLE_PASSWORD` | App password from Pi-hole **Settings → API → App password** |
   | `DEMO_MODE` | Leave as `false` |
   | `PORT` | Backend port (default `3000`) |

3. Start the backend and frontend in two terminals:

   ```bash
   # Terminal 1 — backend
   npm run dev:server

   # Terminal 2 — frontend
   npm run dev:client
   ```

4. Open the URL printed by the frontend dev server (typically `http://localhost:5173`).

The backend authenticates with Pi-hole using your app password. The password is never sent to the browser.

## Run (demo mode)

No Pi-hole required. The app replays the bundled sanitized dataset, `data/demo-dataset.json`, at its real capture dates and labels the board **DEMO MODE**. A replay clock under the label shows the local date and time of the latest event. The dataset keeps the capture's real timing and block rate, but holds no real allowed domain and no client or device name. The replay loops until you stop it. Synthetic zombies are used only when the dataset file is missing.

```bash
cp .env.example .env
# DEMO_MODE is set to false in .env.example;
# either set it to true or leave PIHOLE_URL blank.
```

Then start both processes:

```bash
# Terminal 1 — backend
npm run dev:server

# Terminal 2 — frontend
npm run dev:client
```

Open `http://localhost:5173`. Demo mode starts automatically when `DEMO_MODE=true` or when `PIHOLE_URL` is empty.

## Run (replay a capture file)

No Pi-hole required. The app plays back a local capture file, such as one recorded in live mode with `CAPTURE_MODE=true`, and labels the board **REPLAY**.

Set the path in `.env`:

```
REPLAY_FILE=data/capture/capture.jsonl
```

Then start both processes as above. Replay wins over Pi-hole settings and `DEMO_MODE`. It never records a new capture. If the file cannot be read, the backend prints an error and exits. The replay loops, and the same replay clock shows under the **REPLAY** label.

## Replay speed, gaps and start time

Demo mode and capture replay both read three settings:

- `REPLAY_SPEED` plays faster or slower (0.1 to 200). Above 1, the label shows it, for example **DEMO MODE 20x**. Totals, block rate and DEFCON use the original event times, so they do not change with speed.
- `REPLAY_MAX_GAP_MS` caps the wait between events. Use it for long quiet stretches in a capture, such as a night with no traffic. Event times do not change; the replay clock jumps ahead.
- `REPLAY_START_MS` starts that many ms into the capture. To start at a date, let the `replay:start` script work out the offset:

  ```bash
  REPLAY_START_MS=$(npm run -s replay:start -- 2026-11-21T18:00)
  export REPLAY_START_MS
  DEMO_MODE=true REPLAY_SPEED=20 REPLAY_MAX_GAP_MS=5000 npm run dev:server
  ```

  The usage is `npm run replay:start -- <date> [<file>]`. `<file>` defaults to `data/demo-dataset.json`; for a capture replay, pass the `REPLAY_FILE` path. The offset is the target epoch ms minus the dataset's `startTime`, or minus the earliest capture record time for a capture file. A date with no zone is local time.

Details: [docs/getting-started.md](docs/getting-started.md#replay-speed-gaps-and-start-time). For a run-and-test checklist, see [docs/runbook.md](docs/runbook.md).

## Environment variables

All of these except the three `REPLAY_SPEED`, `REPLAY_MAX_GAP_MS` and `REPLAY_START_MS` rows are in `.env.example`. Set those three in `.env` or on the command line.

| Variable | Description |
|---|---|
| `PIHOLE_URL` | Base URL of your Pi-hole v6 instance. Empty means demo mode |
| `PIHOLE_PASSWORD` | Pi-hole app password. Stays on the backend |
| `DEMO_MODE` | `true` forces demo mode |
| `PORT` | Backend port. Default `3000` |
| `CAPTURE_MODE` | `true` records live queries to `data/capture/capture.jsonl`. Live mode only |
| `REPLAY_FILE` | Path to a local capture file to replay. No default |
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

## Credits

- City coordinates: GeoNames (geonames.org), CC BY 4.0

## License

MIT — see [LICENSE](LICENSE).

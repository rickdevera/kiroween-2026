<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->

# Getting started with ZWACS

ZWACS turns the DNS queries your Pi-hole blocks into a horde of cartoon zombies. Each one launches from its tracker company's home country and shambles toward your house. Your job is to shoot them down.

For how the pieces fit together, see [architecture.md](architecture.md). For a short overview, see the [README](../README.md).

There are three ways to run the board. Pick one.

| Way | Needs a Pi-hole | Board label |
|---|---|---|
| Replay the bundled dataset | No | REPLAY |
| Live Pi-hole | Yes (v6) | none |
| Replay a capture file | No | REPLAY |

## Before you start

You need Node.js 20 or later and npm 10 or later. Then, from the repo folder:

```bash
npm install
npm run build:dataset
cp .env.example .env
```

`npm run build:dataset` builds the local map of tracker-company locations and writes `data/origins.json`. Run it once after cloning.

To load the dataset from somewhere else, set `ORIGINS_FILE` in `.env` to the file's path. It is optional. Without it, the backend reads `data/origins.json` at the repo root, whatever folder you start it from.

All settings live in `.env`. The backend reads it when `npm run dev:server` starts, so restart the backend after you change it.

## Start the two processes

Every way below uses the same two commands. Run each in its own terminal:

```bash
# Terminal 1: backend
npm run dev:server

# Terminal 2: frontend
npm run dev:client
```

Open the URL the frontend prints, typically `http://localhost:5173`.

The backend listens on `PORT`, which defaults to `3000`. Change it by setting `PORT` in `.env`. The board connects to the backend on port `3000`.

### Check the dataset line

In every way below, the backend's first line is about the origin dataset. When the dataset loads, it looks like this:

```
[mapper] Loaded <count> origin entries from <path>
```

If the file is missing, unreadable, or empty, the line starts with `[mapper] WARNING:` instead. It suggests running `npm run build:dataset` or setting `ORIGINS_FILE`. The board still runs, but every zombie comes from one of the 8 "unidentified" fallback points. The line never shows a domain name.

### Which way runs

The backend picks its data source when it starts, in this order:

1. `REPLAY_FILE` is set: replay that capture file.
2. Otherwise, `PIHOLE_URL` is set: live Pi-hole.
3. Otherwise: replay the bundled dataset, `data/demo-dataset.json`. If that file is missing or cannot be read, replay synthetic zombies instead.

An empty value counts as unset. Every replay, synthetic zombies included, shows the **REPLAY** label. Live mode shows no label.

## Way 1: Replay the bundled dataset (no Pi-hole)

The board replays the bundled sanitized dataset, `data/demo-dataset.json`. It keeps the real timing and block rate of a recorded capture, but holds no real allowed domain and no client or device name. Nothing on your network is shown.

`.env.example` has `PIHOLE_URL` and `REPLAY_FILE` commented out, so the `.env` you copied from it already picks this way. Start the two processes.

If your `.env` sets `PIHOLE_URL`, comment that line out, or set it to empty for one run:

```bash
PIHOLE_URL= npm run dev:server
```

The backend logs `[replay] Starting replay of the bundled dataset; no Pi-hole configured.`, then one line like this:

```
[replay] Replaying <path to data/demo-dataset.json>: <count> events at 1x, start 0 ms, no gap cap, looping.
```

The board shows a **REPLAY** label. The label is there so nobody mistakes the zombies for live traffic. When the dataset reaches its last event, it starts again from the first (or from `REPLAY_START_MS`), and keeps going until you stop the backend.

If `data/demo-dataset.json` is missing or unusable, the backend logs `[replay] Starting replay of the synthetic fallback; no Pi-hole configured and no usable dataset at <path>.` and emits one synthetic zombie per second instead. The board still shows **REPLAY**.

### The replay clock

When the board plays a file (the bundled dataset or a capture file), a clock line sits right under the **REPLAY** label. It shows the local date and time of the latest event, as `YYYY-MM-DD HH:MM:SS`, and changes at most once per second. After a loop, it goes back to the capture's own date. The clock is hidden in live mode and for synthetic zombies. It is display only and changes no count, score or Threat Level.

## Way 2: Live Pi-hole

The board shows your real blocked queries.

In `.env`, remove the `#` in front of `PIHOLE_URL` and fill in both lines:

```
PIHOLE_URL=http://pi.hole
PIHOLE_PASSWORD=your-app-password-here
```

Leave `REPLAY_FILE` commented out, because it wins over `PIHOLE_URL`.

- `PIHOLE_URL` is the base URL of your Pi-hole v6, with no trailing slash. For example, `http://pi.hole` or `http://192.168.1.2`.
- `PIHOLE_PASSWORD` is the app password from Pi-hole **Settings > API > App password**.

Then start the two processes. The backend logs `Pi-hole auth OK. Starting poll loop.` and then polls every 5 seconds. The board shows no source label in live mode.

Your password stays in the backend and never goes to the browser. If auth fails, the backend prints the error and exits.

### Optional: save a capture

To record live queries to `data/capture/capture.jsonl`, set this in `.env`:

```
CAPTURE_MODE=true
```

Capture only works in live mode.

## Way 3: Replay a capture file

Replay plays back a saved capture file, such as one recorded in live mode. It reads a local file only.

In `.env`, set the path to a capture file you choose:

```
REPLAY_FILE=<capture file>
```

Then start the two processes. The backend logs `[replay] Replaying <file>: <count> events at 1x, start 0 ms, no gap cap, looping.`, and the board shows a **REPLAY** label with the replay clock under it.

Replay wins over everything else. It ignores `PIHOLE_URL`, it never records a new capture, and it never falls back to synthetic zombies. If the file cannot be read, the backend prints an error and exits. Like the bundled dataset, it loops until you stop it.

## Replay speed, gaps and start time

These three settings apply to both the bundled dataset and a `REPLAY_FILE` replay. Live mode and synthetic zombies ignore them.

| Variable | What it does |
|---|---|
| `REPLAY_SPEED` | Speed multiplier. Default `1`, range `0.1` to `200`. An invalid value logs one line and uses `1` |
| `REPLAY_MAX_GAP_MS` | Cap on the wait between events, in ms, applied before the speed. Unset means no cap |
| `REPLAY_START_MS` | Start offset into the capture, in ms. Unset means `0` |

Speed changes only how fast zombies appear. Totals, the block rate and the Threat Level come from the original event times, so they are the same at any speed. When the speed is above 1, the label shows it, for example **REPLAY 20x**.

An invalid value logs one line and the backend keeps running:

- `REPLAY_SPEED` that is not a number from 0.1 to 200: `[replay] REPLAY_SPEED="abc" is not a number from 0.1 to 200; using 1.`
- `REPLAY_MAX_GAP_MS` that is not a positive number: no cap.
- `REPLAY_START_MS` that is not a number 0 or above: start at 0.

### Skip long quiet stretches

A capture can have long stretches with no queries, for example overnight or while the network was off. Replay waits through them. At 1x a 10-hour gap is 10 hours of empty board, and even at 200x it is 3 minutes.

`REPLAY_MAX_GAP_MS` shortens any wait longer than its value to that value, before the speed applies. Event times do not change, so totals and the Threat Level stay the same, and the replay clock jumps ahead across the gap.

```bash
REPLAY_SPEED=20 REPLAY_MAX_GAP_MS=5000 npm run dev:server
```

### Start at a date

`REPLAY_START_MS` is an offset, not a date. To get the offset for a date, run:

```bash
npm run replay:start -- <date> [<file>]
```

- `<date>` is ISO 8601, in the form `YYYY-MM-DDTHH:MM`, and must fall inside the file's range. With no zone it is local time. With `Z` or an offset such as `+01:00` it is that zone.
- `<file>` defaults to `data/demo-dataset.json`. For a capture replay, pass the same file you set as `REPLAY_FILE`. The script does not read `REPLAY_FILE`.

The script prints only the number, so you can capture it in the shell. Use `-s` so npm prints nothing else:

```bash
# Terminal 1: the bundled dataset from a date, at 20x
REPLAY_START_MS=$(npm run -s replay:start -- <date>)
export REPLAY_START_MS
REPLAY_SPEED=20 npm run dev:server
```

For a capture file you choose:

```bash
REPLAY_START_MS=$(npm run -s replay:start -- <date> <capture file>)
export REPLAY_START_MS
REPLAY_FILE=<capture file> npm run dev:server
```

The formula:

- For the dataset: `REPLAY_START_MS` = target epoch ms minus the dataset's `startTime`.
- For a capture file (`.jsonl`): `REPLAY_START_MS` = target epoch ms minus the earliest capture record time.

When the date cannot be parsed, is before the start, is after the last event, or the file is missing, the script prints one `[replay:start]` line on stderr, prints nothing on stdout, and exits with status 1.

Every loop pass also begins at `REPLAY_START_MS`, and totals count from that point.

### Build a new ORIGINS_FILE for a replay

A capture can hold tracker domains that the origin dataset does not know. Those zombies come from the fallback points. To give them a real origin, add their companies to the curated table, rebuild, and point `ORIGINS_FILE` at the result. Run these from the repo folder, in order:

```bash
# 1. See the blocked domains and how many the mapper already knows.
#    Read the "Top blocked domains" list and the
#    "Origin-mapper coverage of blocked domains" line at the end.
npm run capture:summary -- <capture file>

# 2. Edit data/company-countries.json. Add a row for each missing company,
#    or add the missing domains to an existing row (shape below).

# 3. Rebuild the dataset. This always writes data/origins.json.
npm run build:dataset

# 4. Keep this dataset under its own name, then point ORIGINS_FILE at it.
cp data/origins.json data/capture/origins-replay.json
#    In .env:
#    ORIGINS_FILE=data/capture/origins-replay.json

# 5. Check coverage again. This reads data/origins.json, which step 3 just wrote.
npm run capture:summary -- <capture file>

# 6. Start the replay. The backend's first line should read
#    [mapper] Loaded <count> origin entries from <path to origins-replay.json>
REPLAY_FILE=<capture file> npm run dev:server
```

Each row in `data/company-countries.json` has this shape. `city`, `lat`, and `lon` are optional. Without `lat` and `lon`, the build uses the country's centroid.

```json
{
  "company": "<company name>",
  "country": "<two-letter country code, for example US>",
  "city": "<city>",
  "lat": 0.0,
  "lon": 0.0,
  "domains": ["<registrable domain, for example example.com>"]
}
```

What the scripts actually do:

- `npm run build:dataset` always writes `data/origins.json`. It has no output option, so copy the file (step 4) before the next build overwrites it. It downloads the Tracker Radar entity map, and it fails without writing if the result has fewer than 100 entries.
- `npm run capture:summary` always reads `data/origins.json` in the folder you run it from. It does not read `ORIGINS_FILE`. If that file is missing, it uses `data/origins.json.example` and coverage will be low.
- `capture:summary` lists only the top 10 blocked domains. A capture can have more blocked domains than the list shows. The coverage line counts all of them.
- The list shows full host names, such as `pagead2.googlesyndication.com`. The mapper looks up the registrable domain (`googlesyndication.com`), so put the registrable domain in `domains`.
- `ORIGINS_FILE` is resolved against the folder you start the backend from. Start it from the repo folder.
- `data/origins.json` and `data/capture/` are gitignored, so the copy in step 4 stays out of version control.

## Copy-paste examples

Each example starts from the repo folder, and each uses two terminals. The first two commands (`npm install` and `npm run build:dataset`) only need to run once. Variables set on the command line apply to that run and take precedence over the same names in `.env`.

### Example 1: Replay the bundled dataset

```bash
# Once, after cloning
npm install
npm run build:dataset

# Terminal 1: backend, replays the bundled sanitized dataset.
# The empty values win over PIHOLE_URL or REPLAY_FILE in .env.
PIHOLE_URL= REPLAY_FILE= npm run dev:server

# Terminal 2: frontend
npm run dev:client
```

Open `http://localhost:5173`. The board shows the **REPLAY** label and the replay clock under it. To play it faster, start the backend with `PIHOLE_URL= REPLAY_FILE= REPLAY_SPEED=20 npm run dev:server`. The label then reads **REPLAY 20x**.

### Example 2: Replay a capture file

```bash
# Once, after cloning
npm install
npm run build:dataset

# Terminal 1: backend, play back a capture file you choose
REPLAY_FILE=<capture file> npm run dev:server

# Terminal 2: frontend
npm run dev:client
```

Open `http://localhost:5173`. The board shows the **REPLAY** label. Replace `<capture file>` with the path of any capture file you have.

### Example 3: Monitor a live Pi-hole

```bash
# Once, after cloning
npm install
npm run build:dataset

# Terminal 1: backend, real blocked queries from your Pi-hole v6
PIHOLE_URL=http://pi.hole PIHOLE_PASSWORD=your-app-password-here npm run dev:server

# Terminal 2: frontend
npm run dev:client
```

Open `http://localhost:5173`. The board shows no source label. Use your own Pi-hole URL and app password. If `.env` sets `REPLAY_FILE`, remove that line first, because replay wins over live mode. To set the backend port, add `PORT=3000` (or your number) to the Terminal 1 command. The board connects on port `3000`.

## Settings at a glance

| Variable | What it does |
|---|---|
| `PIHOLE_URL` | Base URL of your Pi-hole v6. Commented out in `.env.example`. When it and `REPLAY_FILE` are both unset, the bundled `data/demo-dataset.json` is replayed |
| `PIHOLE_PASSWORD` | Pi-hole app password |
| `PORT` | Backend port. Default `3000` |
| `CAPTURE_MODE` | `true` records live queries. Live mode only |
| `REPLAY_FILE` | Path to a capture file to replay. Wins over `PIHOLE_URL`. No default |
| `ORIGINS_FILE` | Path to the origin dataset. Optional. Default `data/origins.json` at the repo root |
| `REPLAY_SPEED` | Replay speed multiplier. Default `1`, range `0.1` to `200`. An invalid value logs one line and uses `1` |
| `REPLAY_MAX_GAP_MS` | Cap on the wait between events, applied before speed. Unset means no cap |
| `REPLAY_START_MS` | Start offset into the capture, in ms. Unset means `0` |

For the components, the privacy boundary, and the datasets behind these settings, see [architecture.md](architecture.md).

<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->

# ZWACS manual pages

Back to the [README](README.md).

## Manual pages

Paths are relative to the repo root. `npm run` starts every script from the repo root, so paths that a script resolves against the working directory land in the repo. Arguments go after `--`, as in `npm run capture:summary -- data/capture/capture.jsonl`.

### dev:server

**NAME**

`dev:server` - start the ZWACS backend in watch mode

**SYNOPSIS**

```
npm run dev:server
```

**DESCRIPTION**

Runs `tsx watch --env-file-if-exists=.env src/server/index.ts`. Restarts when a source file changes. Loads `.env` when the file exists.

At startup it loads the origin dataset and prints one line: `[mapper] Loaded <count> origin entries from <path>`, or a `[mapper] WARNING:` line when the dataset is missing, unreadable, or empty. It then picks one source:

1. Replay of a capture file, when `REPLAY_FILE` is set. Prints `[replay] Replaying <file>: <count> events at <speed>x, start <ms> ms, <no gap cap | gap cap <ms> ms>, looping.` Exits with status 1 if the file cannot be read. Never records a capture.
2. Live Pi-hole, when `PIHOLE_URL` is set. Checks the app password, exits with status 1 if auth fails, then polls Pi-hole every 5 seconds starting from one minute ago.
3. Replay of the bundled dataset otherwise. Prints `[replay] Starting replay of the bundled dataset; no Pi-hole configured.`, then replays the bundled sanitized dataset `data/demo-dataset.json` and prints `[replay] Replaying <path>: <count> events at <speed>x, start <ms> ms, <no gap cap | gap cap <ms> ms>, looping.` Only when that file is missing or unusable, it prints `[replay] Starting replay of the synthetic fallback; no Pi-hole configured and no usable dataset at <path>.` and emits one synthetic event per second.

An empty value counts as unset, so `PIHOLE_URL= npm run dev:server` replays the bundled dataset even when `.env` sets `PIHOLE_URL`.

Both file replays (1 and the dataset in 3) loop: after the last event they start again from `REPLAY_START_MS`, with later timestamps and new ids, until stopped. Each replayed event carries the speed, which the board shows next to the label when it is above 1 (`REPLAY 20x`), and the board shows a replay clock with the local date and time of the latest event under the label. Every replay, the synthetic fallback included, is labelled **REPLAY**. Live mode has no label. Live mode and the synthetic generator carry no speed and show no clock.

Events go to the browser over Server-Sent Events on `PORT`.

**OPTIONS**

none

**ENVIRONMENT**

- `PIHOLE_URL`: Pi-hole v6 base URL. Commented out in `.env.example`. When it and `REPLAY_FILE` are both unset or empty, the bundled `data/demo-dataset.json` is replayed.
- `PIHOLE_PASSWORD`: Pi-hole app password. Stays on the backend.
- `PORT`: HTTP port for the event stream. Default `3000`.
- `CAPTURE_MODE`: `true` records live queries. Live mode only.
- `REPLAY_FILE`: capture file to replay. Wins over `PIHOLE_URL`. No default.
- `ORIGINS_FILE`: origin dataset path, resolved against the working directory. Default `data/origins.json`.
- `REPLAY_SPEED`: replay speed multiplier. Default 1, range 0.1 to 200. An invalid value logs one line and uses 1. Changes only when zombies appear; totals, block rate and the Threat Level use the original event times.
- `REPLAY_MAX_GAP_MS`: cap on the wait between events, applied before speed. Unset means no cap. Use it to skip long quiet stretches in a capture. Event times do not change. A value that is not a positive number logs one line and means no cap.
- `REPLAY_START_MS`: start offset into the capture, in ms. Unset means 0. Earlier events are skipped, and every loop pass starts at the same point. A value that is not a number 0 or above logs one line and means 0. See [replay:start](#replaystart) to get the offset for a date.

**FILES**

- `.env`: read when present.
- `data/origins.json`, or the `ORIGINS_FILE` path: read at startup.
- `data/demo-dataset.json`: read when `REPLAY_FILE` and `PIHOLE_URL` are both unset.
- The `REPLAY_FILE` path: read in replay mode.
- `data/capture/capture.jsonl`: appended to in live mode when `CAPTURE_MODE=true`. Events already in the file (same id) are not written again.

**EXAMPLES**

```bash
# Capture file, live, or the bundled dataset, depending on .env
npm run dev:server

# Replay the bundled dataset for one run, even when .env sets PIHOLE_URL
PIHOLE_URL= npm run dev:server

# Replay a capture file you choose, with its own origin dataset
REPLAY_FILE=<capture file> ORIGINS_FILE=<origin dataset> npm run dev:server

# The bundled dataset at 20x, with waits between events capped at 5 s
PIHOLE_URL= REPLAY_FILE= REPLAY_SPEED=20 REPLAY_MAX_GAP_MS=5000 npm run dev:server

# The bundled dataset from a date
REPLAY_START_MS=$(npm run -s replay:start -- <date>)
export REPLAY_START_MS
PIHOLE_URL= REPLAY_FILE= npm run dev:server
```

### dev:client

**NAME**

`dev:client` - start the Vite dev server for the board

**SYNOPSIS**

```
npm run dev:client
```

**DESCRIPTION**

Runs `vite` with `vite.config.ts`, which sets the root to `src/client`. Open the URL Vite prints, typically `http://localhost:5173`. The board connects to the backend event stream on port `3000`. Start `dev:server` first.

**OPTIONS**

none

**ENVIRONMENT**

none

**FILES**

- `vite.config.ts`: read.
- `src/client/`: served.

**EXAMPLES**

```bash
npm run dev:client
```

### build

**NAME**

`build` - compile the backend and bundle the frontend

**SYNOPSIS**

```
npm run build
```

**DESCRIPTION**

Runs `tsc -p tsconfig.json && vite build`. `tsc` type-checks and compiles `src/` into `dist/`. If `tsc` fails, `vite build` does not run. `vite build` bundles `src/client` into `dist/client` and empties that folder first.

**OPTIONS**

none

**ENVIRONMENT**

none

**FILES**

- `tsconfig.json`, `vite.config.ts`: read.
- `src/`: read.
- `dist/`: written by `tsc`.
- `dist/client/`: emptied, then written by `vite build`.

**EXAMPLES**

```bash
npm run build
```

### build:dataset

**NAME**

`build:dataset` - build the origin dataset `data/origins.json`

**SYNOPSIS**

```
npm run build:dataset
```

**DESCRIPTION**

Runs `tsx scripts/build-dataset.ts`. Downloads the DuckDuckGo Tracker Radar entity map (the only network call, and no queried domain is part of it) and joins it with `data/company-countries.json`. Each row's own `domains` are written first, then the Tracker Radar domains of the entity whose key equals the row's `company`. When a domain appears twice, the first one wins. Coordinates come from the row's `lat` and `lon` when both are valid, else from a built-in country centroid. Rows whose country has no centroid are skipped.

Prints `Wrote <count> entries to <path>` on success. Writes nothing and exits with status 1 when the result has fewer than 100 entries, when `data/company-countries.json` is missing, or when the download fails.

The input and output paths are fixed. They resolve against the repo root, not the working directory. To keep a dataset under another name, copy `data/origins.json` and point `ORIGINS_FILE` at the copy.

**OPTIONS**

none

**ENVIRONMENT**

none

**FILES**

- `data/company-countries.json`: read.
- `data/origins.json`: written, replacing any existing file.

**EXAMPLES**

```bash
npm run build:dataset

# Keep this build under its own name for a replay
npm run build:dataset
cp data/origins.json data/capture/origins-replay.json
```

### build:demo-dataset

**NAME**

`build:demo-dataset` - build the sanitized demo dataset from a capture file

**SYNOPSIS**

```
npm run build:demo-dataset [-- [capture-file] [output-file] [--list]]
```

**DESCRIPTION**

Runs `tsx scripts/build-demo-dataset.ts`. Reads a capture file and keeps every event except local-name and IP lookups. Each kept event is stored with its time offset and its status (blocked or allowed). A blocked event keeps its real registrable domain only when the origin dataset knows it. Every other kept event gets a numbered `.invalid` placeholder, such as `allowed-17.invalid` or `blocked-4.invalid`, and the same real domain always gets the same placeholder. Client or device names and ids are dropped. Prints `Wrote <path>`, the counts kept and dropped, the block rate, and the start time. Never prints capture lines. Makes no network call.

Exits with status 1 when the capture file does not exist. When `data/origins.json` is missing, it prints a warning and uses `data/origins.json.example`, so almost every blocked domain becomes a placeholder.

**OPTIONS**

- `capture-file`: first positional argument. Capture file to read, resolved against the working directory. Default `data/capture/capture.jsonl`.
- `output-file`: second positional argument. File to write, resolved against the working directory. Default `data/demo-dataset.json`.
- `--list`: also print each distinct kept domain, one per line, sorted.

Any argument that starts with `--` is treated as a flag, not a path. `--list` is the only flag the script reads.

**ENVIRONMENT**

none. The script does not read `ORIGINS_FILE`.

**FILES**

- `data/capture/capture.jsonl`, or `capture-file`: read.
- `data/origins.json`: read. Falls back to `data/origins.json.example`.
- `data/demo-dataset.json`, or `output-file`: written. Parent folders are created.

**EXAMPLES**

```bash
# Default capture file and output
npm run build:demo-dataset

# Review the kept domains
npm run build:demo-dataset -- --list

# Another capture file and output path
npm run build:demo-dataset -- data/capture/capture-burst.jsonl data/demo-burst.json
```

### replay:start

**NAME**

`replay:start` - print the `REPLAY_START_MS` offset for a date

**SYNOPSIS**

```
npm run replay:start -- <date> [<file>]
```

**DESCRIPTION**

Runs `tsx scripts/replay-start.ts`. Reads the replay file with the backend's own readers, finds the time of its first event, and prints the offset of `<date>` from that time, in ms. Prints only the number on stdout, so the output can go straight into `REPLAY_START_MS`. Use `npm run -s` so npm adds nothing to stdout.

The formula:

- Dataset (any file that does not end in `.jsonl`): `REPLAY_START_MS` = target epoch ms minus the dataset's `startTime`. A dataset with no `startTime` uses the backend's fixed anchor, 2025-10-31T00:00:00Z.
- Capture file (`.jsonl`): `REPLAY_START_MS` = target epoch ms minus the earliest capture record time.

This is the same point the backend measures `REPLAY_START_MS` from.

On an error, prints one line starting with `[replay:start]` on stderr, prints nothing on stdout, and exits with status 1. Errors: no date or extra arguments (prints the usage), a date that cannot be parsed, a date before the first event or after the last, a missing or unreadable file, or a file with no events. Error lines name only the path or the boundary time, never a domain, client or capture line. Local file I/O only. Makes no network call.

**OPTIONS**

- `date`: first positional argument. Required. ISO 8601 date or date-time, in the form `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM`. Seconds and milliseconds are optional. With no zone it is local time (a date alone is local midnight). `Z`, `+HH:MM`, `+HHMM` or `+HH` (or `-`) means that zone. Out-of-range fields, such as `2026-02-30` or `24:00`, cannot be parsed.
- `file`: second positional argument. Replay file to read, resolved against the working directory. Default `data/demo-dataset.json`.

**ENVIRONMENT**

none. The script does not read `REPLAY_FILE`. Pass that path as `file`.

**FILES**

- `data/demo-dataset.json`, or `file`: read.

**EXAMPLES**

```bash
# Offset into the bundled dataset for a local date and time
npm run -s replay:start -- <date>

# The same, straight into the variable, then replay the bundled dataset
REPLAY_START_MS=$(npm run -s replay:start -- <date>)
export REPLAY_START_MS
PIHOLE_URL= REPLAY_FILE= npm run dev:server

# A capture file you choose. Use the same path as REPLAY_FILE
REPLAY_START_MS=$(npm run -s replay:start -- <date> <capture file>)
export REPLAY_START_MS
REPLAY_FILE=<capture file> npm run dev:server
```

### capture:summary

**NAME**

`capture:summary` - print statistics for a capture file

**SYNOPSIS**

```
npm run capture:summary [-- [capture-file]]
```

**DESCRIPTION**

Runs `tsx scripts/capture-summary.ts`. Prints, in order: total, blocked, and allowed counts; traffic per hour in local time; the status breakdown; peak rates per minute and per second; burst minutes; the count of distinct blocked domains; the top 10 domains, top 10 blocked domains, and top 10 clients; and an "Origin-mapper coverage of blocked domains" line. The top lists show full host names. The coverage line uses the registrable domain, as the mapper does. Makes no network call.

Exits with status 1 when the capture file does not exist. When `data/origins.json` is missing, it prints a warning and uses `data/origins.json.example`, so coverage is low.

**OPTIONS**

- `capture-file`: first positional argument. Capture file to read, resolved against the working directory. Default `data/capture/capture.jsonl`.

**ENVIRONMENT**

none. The script always reads `data/origins.json` and does not read `ORIGINS_FILE`.

**FILES**

- `data/capture/capture.jsonl`, or `capture-file`: read.
- `data/origins.json`: read. Falls back to `data/origins.json.example`.

**EXAMPLES**

```bash
npm run capture:summary

npm run capture:summary -- data/capture/capture-old.jsonl
```

### capture:backfill

**NAME**

`capture:backfill` - pull Pi-hole query history into the capture file

**SYNOPSIS**

```
npm run capture:backfill -- --hours N
```

**DESCRIPTION**

Runs `tsx --env-file-if-exists=.env scripts/capture-backfill.ts`. Signs in to Pi-hole, pages through the queries from the last `N` hours, and appends them to the capture file. Queries already in the file (same id) are skipped. Signs out when done. Prints one line: `[backfill] fetched <n>, new <n>, skipped <n>, total <n>`.

Exits with status 1 when `--hours` is missing or not above 0, when `PIHOLE_URL` or `PIHOLE_PASSWORD` is not set, when auth fails, or when a page request fails.

**OPTIONS**

- `--hours N`: required. How many hours back to pull. `N` is a number above 0. Fractions are allowed.

**ENVIRONMENT**

- `PIHOLE_URL`: Pi-hole v6 base URL. Required.
- `PIHOLE_PASSWORD`: Pi-hole app password. Required.

**FILES**

- `.env`: read when present.
- `data/capture/capture.jsonl`: appended to. Parent folders are created.

**EXAMPLES**

```bash
# Last 24 hours
npm run capture:backfill -- --hours 24

# Last 30 minutes
npm run capture:backfill -- --hours 0.5
```

### test

**NAME**

`test` - run the test suite once

**SYNOPSIS**

```
npm test
```

**DESCRIPTION**

Runs `vitest run` with `vitest.config.ts`. Runs every `tests/**/*.test.ts` file in a Node environment, then exits. The exit status is non-zero when a test fails.

**OPTIONS**

none

**ENVIRONMENT**

none

**FILES**

- `vitest.config.ts`: read.
- `tests/**/*.test.ts`: run.

**EXAMPLES**

```bash
npm test
```

### test:watch

**NAME**

`test:watch` - run the test suite in watch mode

**SYNOPSIS**

```
npm run test:watch
```

**DESCRIPTION**

Runs `vitest` with `vitest.config.ts`. Runs the same files as `test`, then reruns them when a file changes. Stop it with Ctrl+C.

**OPTIONS**

none

**ENVIRONMENT**

none

**FILES**

- `vitest.config.ts`: read.
- `tests/**/*.test.ts`: run.

**EXAMPLES**

```bash
npm run test:watch
```

### lint

**NAME**

`lint` - lint the TypeScript sources and tests

**SYNOPSIS**

```
npm run lint
```

**DESCRIPTION**

Runs `eslint src tests` with `eslint.config.js`. Applies the `@typescript-eslint` recommended rules to `src/**/*.ts` and `tests/**/*.ts`, and warns on `console` calls other than `console.error` and `console.warn`. Changes no file.

**OPTIONS**

none

**ENVIRONMENT**

none

**FILES**

- `eslint.config.js`, `tsconfig.test.json`: read.
- `src/`, `tests/`: read.

**EXAMPLES**

```bash
npm run lint
```

### format

**NAME**

`format` - format the TypeScript sources and tests

**SYNOPSIS**

```
npm run format
```

**DESCRIPTION**

Runs `prettier --write src tests` with `.prettierrc`. Rewrites files in place.

**OPTIONS**

none

**ENVIRONMENT**

none

**FILES**

- `.prettierrc`: read.
- `src/`, `tests/`: read and rewritten in place.

**EXAMPLES**

```bash
npm run format
```

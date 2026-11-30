<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->

# ZWACS architecture

ZWACS has two parts. A small Node.js backend reads DNS queries, works out where each one comes from, and streams them out. A Vite browser app draws the big board, where blocked queries shamble in as zombies and allowed queries show as pale arcs.

To install and run it, see [getting-started.md](getting-started.md). For a short overview, see the [README](../README.md).

## Data flow

Source, picked once at startup (R2.1):

```
REPLAY_FILE set? ──yes──> capture file replay          (mode replay, label REPLAY)
   │ no
PIHOLE_URL set?  ──yes──> Pi-hole v6 API, live         (mode live, no label)
   │ no
   └────────────────────> data/demo-dataset.json replay (mode replay, label REPLAY)
                            missing or unreadable:
                            synthetic fallback          (mode replay, label REPLAY)
```

Then, for every source:

```
source ──> normalizer ──> origin mapper ──> event stream (SSE) ──> browser board
                          (data/origins.json)   GET /events
```

1. **One source per run.** The backend picks a single source when it starts (`selectSource` in `src/server/demo/select.ts`, called from `src/server/index.ts`). An empty value counts as unset.
   1. `REPLAY_FILE` is set: replay that capture file.
   2. Otherwise, `PIHOLE_URL` is set: live Pi-hole.
   3. Otherwise: replay the bundled sanitized dataset, `data/demo-dataset.json`. If it is missing or cannot be read, replay the synthetic generator.
2. **Same event shape.** Every source emits the same `QueryEvent { id, time, domain, client, status }`, where `status` is `blocked` or `allowed`.
3. **Normalize, then map.** For each event, the event stream normalizes the domain and looks up its origin.
4. **Stream to the browser.** The backend sends each event, plus its `origin` and the source `mode` (`live` or `replay`), as one Server-Sent Events message on `GET /events`. A file replay, the bundled dataset or a capture file, also sends its `speed`. Live and the synthetic generator send none.
5. **Draw.** The browser launches a zombie for a blocked event and draws an arc for an allowed one. It shows a **REPLAY** label for `replay`, with the speed beside it above 1 (for example **REPLAY 20x**), and no label for `live`.

## Backend components (`src/server/`)

| Component | Directory | What it does |
|---|---|---|
| Entry point | `src/server/index.ts` | Loads the origin dataset, picks the source, starts the event stream. In live mode it polls Pi-hole every 5 seconds. |
| Pi-hole client | `src/server/pihole/` | Authenticates against the Pi-hole v6 API with the app password, polls queries since a timestamp, and classifies each one as blocked or allowed. `shutdown.ts` ends the Pi-hole session when the process stops. |
| Source selection | `src/server/demo/select.ts` | `selectSource` picks `file` when `REPLAY_FILE` is set, else `live` when `PIHOLE_URL` is set, else `dataset` when `data/demo-dataset.json` loaded, else `synthetic` (R2.1). Every kind except `live` streams with mode `replay`. |
| Replay source | `src/server/demo/replay.ts` | Replays a local capture file (`REPLAY_FILE`) or the bundled dataset in time order with the original timestamps, at the speed, gap cap and start offset set by `REPLAY_SPEED`, `REPLAY_MAX_GAP_MS` and `REPLAY_START_MS`, and loops until stopped. An unreadable `REPLAY_FILE` prints an error and exits. |
| Synthetic fallback | `src/server/demo/source.ts` | Generates synthetic events from a built-in list of domains and clients, one per second. Used only when `data/demo-dataset.json` is missing or cannot be read. Labelled REPLAY, with no speed. |
| Capture | `src/server/capture/` | Writes live queries to `data/capture/capture.jsonl` when `CAPTURE_MODE=true`, skipping ids already in the file. Also holds the capture summary, backfill, and sanitizer code the scripts use. |
| Query normalizer | `src/server/normalizer/` | Lowercases the domain, strips trailing dots, and reduces it to the registrable domain (for example, `pagead2.googlesyndication.com` becomes `googlesyndication.com`). Uses the local public-suffix list in `tldts`. |
| Origin mapper | `src/server/mapper/` | Looks up a normalized domain in the in-memory origin dataset and returns `{ country, lat, lon, company?, confidence }`. |
| Event stream | `src/server/stream/` | HTTP server on `PORT` (default `3000`) with `GET /events` (SSE) and `GET /health`. Sends a keep-alive ping every 15 seconds. |

### Origin mapper details

- The dataset loads once at startup from `ORIGINS_FILE` when it is set, otherwise from `data/origins.json` at the repo root (R3.6).
- The backend prints one startup line (R3.7). On success it reads `[mapper] Loaded <count> origin entries from <path>`. If the file is missing, unreadable, or empty, it prints a warning that suggests `npm run build:dataset` or `ORIGINS_FILE` and says unknown domains will use the fallback points. The line never contains a domain.
- A domain that is not in the dataset gets an "unidentified" origin (`country` "Unknown", `confidence` "unknown"). It lands on one of 8 fixed land points, picked by a 32-bit FNV-1a hash of the normalized domain (R3.2), so the same domain always lands in the same place.
- The same domain always gives the same origin, and every origin is a valid map coordinate.

## Browser components (`src/client/`)

| Component | Directory | What it does |
|---|---|---|
| Entry point | `src/client/main.ts`, `index.html` | Wires the board, HUD, drawer, settings and sound, and opens the event stream. |
| Board | `src/client/board/` | Canvas 2D world map, house marker, zombies, arcs, missiles, explosions, crosshair, keyboard control, scanlines, and the game loop. Connects to `/events` on the page's host at port `3000`. |
| Status | `src/client/status/` | Rolling-window block rate, Threat Level, Pi-hole totals, and the compact corner HUD, which reads `Threat Level n: LABEL`. |
| Insights | `src/client/insights/` | Side drawer with top blocked domains, top tracker companies, top clients, and a plain-language summary. |
| Settings | `src/client/settings/` | Reduced motion, high contrast, and volume preferences; the settings dialog and its panel and key rules; stored settings; Halloween mode; the title and instructions popover; and attract mode. |
| Sound | `src/client/audio/` | Web Audio synthesis of every sound. No audio files and no network requests. Plays at most 5 effects at once. |
| Faces | `src/client/faces/` | Loads the face manifest and preloads the face images. Zombies take the faces in manifest order, then start again from the first. Falls back to a default face if an image fails to load. |
| Whacked! panel | `src/client/fallen/` | Halloween mode only. The title "Whacked!", a 2-column grid with one cell per manifest face, each with a 3-digit hit count (`000` to `999`, then `000`), and the Confirmed hits count, which does not roll over. A count changes when the explosion finishes, and a changed cell asks the shared flash budget for a brief flash. The panel receives face indexes only, never a domain. It sits at the left edge between the HUD and the legend, and hides on small screens or when that space is too short. The folder also holds the Halloween legend. |

The game score (zombies the user shot, shown on the board as `Your hits`) is kept apart from the Pi-hole totals. Shooting never changes the totals or the Threat Level.

## Privacy boundary (R1.5)

- **No queried domain goes to an external service.** The normalizer and the mapper run in the backend process. The mapper is a pure lookup over the in-memory dataset and makes no network call per query.
- **The backend talks only to your Pi-hole.** In live mode, the Pi-hole client contacts the host in `PIHOLE_URL` and nothing else.
- **The password stays on the backend.** `PIHOLE_PASSWORD` is read from the environment and is never part of an SSE message.
- **The browser gets events from your own backend.** Each SSE message carries the event fields (including the domain, which the insight drawer lists) plus the origin and mode. It never carries credentials.
- **Sound gets no domains.** The audio module is told which sound to play and nothing else.
- **Captures stay local.** `data/capture/` is gitignored. Replay reads a local file only and never writes a new capture.

The only network call in the dataset build is the one download of the DuckDuckGo Tracker Radar entity map in `npm run build:dataset`. That download contains no queried domain.

## Datasets (`data/`)

| File | What it is | Built by |
|---|---|---|
| `data/origins.json` | Domain to `{ company, country, lat, lon }` map the origin mapper loads. Gitignored. | `npm run build:dataset` |
| `data/company-countries.json` | Curated table of tracker companies with their country, and city coordinates where known. Input to the dataset build. | Maintained by hand |
| `data/origins.json.example` | Small sample origin dataset. The capture scripts fall back to it when `data/origins.json` is missing. | Maintained by hand |
| `data/demo-dataset.json` | Sanitized demo dataset: every captured event except local-name and IP lookups, each with its time offset and its status (blocked or allowed). A blocked event keeps its real domain only when the origin dataset knows it. Every other event carries a numbered `.invalid` placeholder, such as `allowed-17.invalid` or `blocked-4.invalid`. No client or device names and no ids. | `npm run build:demo-dataset` |
| `data/capture/*.jsonl` | Local capture files, one query per line. Gitignored. | Live mode with `CAPTURE_MODE=true`, or `npm run capture:backfill` |
| `data/world-land-110m.json` | TopoJSON world land outline for the board basemap. | Bundled |
| `data/zombie-face-manifest.json`, `data/images/` | Face manifest and the zombie face images it lists. | Bundled |

`npm run build:dataset` joins `data/company-countries.json` with the Tracker Radar entity map and writes `data/origins.json`. Coordinates come from the company's city (GeoNames, CC BY 4.0) when the table has them, otherwise from the country's centroid. The build fails if it writes fewer than 100 entries.

## Scripts (`scripts/`)

| npm script | File | What it does |
|---|---|---|
| `npm run build:dataset` | `scripts/build-dataset.ts` | Builds `data/origins.json`. |
| `npm run build:demo-dataset` | `scripts/build-demo-dataset.ts` | Builds `data/demo-dataset.json` from a local capture file (default `data/capture/capture.jsonl`). `--list` also prints the kept domains for review. |
| `npm run capture:summary` | `scripts/capture-summary.ts` | Prints statistics for a capture file (default `data/capture/capture.jsonl`). |
| `npm run capture:backfill -- --hours N` | `scripts/capture-backfill.ts` | Pulls the last `N` hours of Pi-hole query history into the capture file. Needs `PIHOLE_URL` and `PIHOLE_PASSWORD`. |

## Environment variables

These come from `.env.example`. `npm run dev:server` reads `.env` at start.

| Variable | What it does |
|---|---|
| `PIHOLE_URL` | Base URL of the Pi-hole v6 instance, no trailing slash. Commented out in `.env.example`. When it and `REPLAY_FILE` are both unset, the bundled `data/demo-dataset.json` is replayed. |
| `PIHOLE_PASSWORD` | Pi-hole app password. Backend only. |
| `PORT` | Backend HTTP port. Default `3000`. The board connects to port `3000`. |
| `CAPTURE_MODE` | `true` writes live queries to `data/capture/capture.jsonl`. Live mode only. |
| `REPLAY_FILE` | Path to a local capture file to replay. Wins over `PIHOLE_URL`. No default. |
| `ORIGINS_FILE` | Path to the origin dataset. Optional. Default `data/origins.json` at the repo root. |

## Not built

The design lists some optional items that are not in the repo:

- The Traffic Simulator add-on (R11).
- The AtomS3 and Atom Lite hardware add-ons (H1 to H5).

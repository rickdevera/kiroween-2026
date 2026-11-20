<!--
Copyright (c) 2025 Richard Devera. All rights reserved.
This file is part of kiroween-2026, a proprietary software product.
Unauthorized copying, distribution, or modification is strictly prohibited.
-->

# Getting started with ZWACS

ZWACS turns the DNS queries your Pi-hole blocks into a horde of cartoon zombies. Each one launches from its tracker company's home country and shambles toward your house. Your job is to shoot them down.

There are three ways to run the board. Pick one.

| Way | Needs a Pi-hole | Board label |
|---|---|---|
| Demo mode | No | DEMO MODE |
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

The backend listens on `PORT`, which defaults to `3000`. Change it by setting `PORT` in `.env`.

The backend picks its data source when it starts, in this order:

1. `REPLAY_FILE` is set: replay.
2. `DEMO_MODE=true`, or `PIHOLE_URL` is empty: demo.
3. Otherwise: live Pi-hole.

## Way 1: Demo mode (no Pi-hole)

The board runs on bundled synthetic zombies. Nothing on your network is shown.

In `.env`, use either of these:

```
DEMO_MODE=true
```

or leave `PIHOLE_URL` empty. Then start the two processes.

The backend logs `Starting in DEMO MODE`, and the board shows a **DEMO MODE** label. The label is there so nobody mistakes the zombies for live traffic.

## Way 2: Live Pi-hole

The board shows your real blocked queries.

In `.env`:

```
PIHOLE_URL=http://pi.hole
PIHOLE_PASSWORD=your-app-password-here
DEMO_MODE=false
```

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

In `.env`, set the path:

```
REPLAY_FILE=data/capture/capture.jsonl
```

Then start the two processes. The backend logs `Starting replay of <file>`, and the board shows a **REPLAY** label.

Replay wins over everything else. It ignores Pi-hole settings and `DEMO_MODE`, it never records a new capture, and it never falls back to synthetic zombies. If the file cannot be read, the backend prints an error and exits.

## Copy-paste examples

Each example starts from the repo folder, and each uses two terminals. The first two commands (`npm install` and `npm run build:dataset`) only need to run once. Variables set on the command line apply to that run and take precedence over the same names in `.env`.

### Example 1: Run demo mode

```bash
# Once, after cloning
npm install
npm run build:dataset

# Terminal 1: backend, synthetic zombies
DEMO_MODE=true npm run dev:server

# Terminal 2: frontend
npm run dev:client
```

Open `http://localhost:5173`. The board shows the **DEMO MODE** label.

### Example 2: Run replay

```bash
# Once, after cloning
npm install
npm run build:dataset

# Terminal 1: backend, play back a saved capture file
REPLAY_FILE=data/capture/capture.jsonl npm run dev:server

# Terminal 2: frontend
npm run dev:client
```

Open `http://localhost:5173`. The board shows the **REPLAY** label. Replace the path with any capture file you have.

### Example 3: Monitor a live Pi-hole

```bash
# Once, after cloning
npm install
npm run build:dataset

# Terminal 1: backend, real blocked queries from your Pi-hole v6
PIHOLE_URL=http://pi.hole PIHOLE_PASSWORD=your-app-password-here DEMO_MODE=false npm run dev:server

# Terminal 2: frontend
npm run dev:client
```

Open `http://localhost:5173`. The board shows no source label. Use your own Pi-hole URL and app password. If `.env` sets `REPLAY_FILE`, remove that line first, because replay wins over live mode. To use a different backend port, add `PORT=3000` (or your number) to the Terminal 1 command.

## Settings at a glance

| Variable | What it does |
|---|---|
| `PIHOLE_URL` | Base URL of your Pi-hole v6 |
| `PIHOLE_PASSWORD` | Pi-hole app password |
| `DEMO_MODE` | `true` forces demo mode |
| `PORT` | Backend port. Default `3000` |
| `CAPTURE_MODE` | `true` records live queries. Live mode only |
| `REPLAY_FILE` | Path to a capture file to replay |

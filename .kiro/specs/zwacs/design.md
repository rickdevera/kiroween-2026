# Design: ZWACS

DRAFT for review. **DECISION** items are not settled.

## Overview

A small web app with a thin backend that talks to Pi-hole. The browser renders the big board. The backend hides the Pi-hole password, normalizes queries, and replays the bundled dataset when no Pi-hole and no capture file are set.

```
Pi-hole v6 API --> Backend (auth, poll, normalize) --> Browser (map, game, panels)
Recorded demo data -----^                                  ^
                                      optional AtomS3 / Atom Lite (stretch)
```

## Components

1. **Pi-hole client** - authenticates, polls recent queries since a timestamp, classifies blocked/allowed, handles errors and retry.
2. **Query normalizer** - lowercases, strips trailing dots, resolves a registrable domain.
3. **Origin mapper** - domain -> company -> country -> coordinates, with an "unknown" fallback to 8 fixed land points (R3.2). Loads the dataset once from `ORIGINS_FILE` or `data/origins.json` at the repo root (R3.6) and prints a startup count-or-warning line (R3.7). Lookups are pure, with no network calls per query.
4. **Event stream** - pushes new events to the browser (polling or server-sent events).
5. **Replay sources** - one `ReplaySource` replays recorded events in the same event shape as the live source, in timestamp order at the original gaps: a local capture file when `REPLAY_FILE` is set, otherwise the bundled sanitized dataset when `PIHOLE_URL` is not set (R2.1). The synthetic generator is the fallback only if the dataset is missing or cannot be read. All three are labelled REPLAY (R2.2). Raw captures stay local and gitignored.
6. **Board renderer** - world map, house marker, arcs, zombies, missiles, explosions.
7. **Game loop** - zombie lifecycle, firing, hit detection, tally.
8. **Status engine** - rolling window, Threat Level, totals.
9. **Insight panel** - side drawer overlaying the full-screen map (top domains, companies, clients, plain-language summary, selected list item details). Opened and closed by a button or a key; never by clicking a zombie.
10. **Settings** - Pi-hole URL/password, auto-detonation (on by default), motion, sound.
11. **Compact HUD** - small corner overlay showing the Threat Level and Pi-hole totals, always visible.
12. **Sound module (optional)** - client-side Web Audio synthesis of the launch, explosion, intercept and ambient hum sounds. See "Sound" below.

## Data model

- `QueryEvent { id, time, domain, client, status: blocked|allowed }`
- `Origin { country, lat, lon, company?, confidence: known|unknown }`
- `Zombie { id, event, origin, state: inbound|shot|detonated }`
- `Status { windowSeconds, blockRate, threatLevel, totals }`

## Decisions needed

| Topic | Options | Tradeoff |
|---|---|---|
| Stack | TypeScript web app (Vite + canvas/SVG map) / Python backend + web front end | TS keeps one language; Python may be quicker for you on the Pi-hole side |
| Origin mapping | Tracker-ownership dataset (local) / upstream IP + GeoIP | Dataset is private and fast but incomplete; GeoIP is broader but leaks queried domains and needs resolving blocked names |
| Map rendering | Canvas + simple projection / D3 geo | Canvas is simpler and faster for many objects; D3 gives better map polish |
| Defense | **Decided:** zombies always detonate (auto, random point in the perimeter band); manual fire is optional and cosmetic | Shows Pi-hole working on a wall display; manual fire keeps the fun without affecting blocking |
| Hosting demo | Static site with bundled demo data | Free and simple; real Pi-hole mode runs locally |

## Traffic Simulator add-on (optional, stretch)

Flow: Simulator container --> Pi-hole (DNS) --> query log --> ZWACS (unchanged). The simulator generates traffic only. ZWACS has no dependency on it and does not change Pi-hole blocklists.

- **Generator (decided):** custom Playwright script in the official Playwright Docker image. Real browser, so ad and tracker lookups happen; full control over seeds, depth, delays, and run mode.
- **Container:** its own `docker-compose.yml` on the Mac, with `dns: [<Pi-hole IP>]` (Docker Desktop on Mac does not use the Mac's DNS settings).
- **Configuration:** one config file for seed sites (mix of ad-heavy and clean), crawl depth, delay range, and duration or continuous mode.
- **Client identification:** ZWACS already reads `client` from QueryEvent. Docker Desktop likely NATs container traffic, so Pi-hole may log the Mac's IP instead of a distinct one. Verify first (first simulator task in the stretch list), then pick from the options below.

| Topic | Options | Tradeoff |
|---|---|---|
| Client identification | Mac IP on a quiet Mac / run the container on another LAN host / filter by run time window | Mac IP is simplest but mixes with real Mac traffic; another host gives a distinct IP but needs a second device; time window needs no IP but depends on logging run start/stop |

### Deployment (stretch)
- One image based on the official Playwright image. Multi-arch build (linux/amd64 + linux/arm64) if the base image does not already cover both. Verify arm64 support first.
- Config via mounted file or env vars (seeds, depth, delay range, duration, Pi-hole DNS address).
- Pi limits: one browser, 1-2 pages.
- Multiple instances: one per machine, each with its own seed profile. Two instances on the same machine would share one client IP.
- Possible issue: if the simulator runs on the same Pi as Pi-hole, its queries may log as the Docker bridge or host address. Verify.
- Replay speed multiplier (R2.4): cosmetic playback timing only; stats come from original timestamps.

## Error handling

- Pi-hole down: banner, keep last state, retry with backoff.
- Bad credentials: clear message, no retry loop.
- Burst of events: cap visible objects and draw a sample; totals stay exact; no summary marker.
- Unknown domain: placed at one of 8 fixed land fallback points (see R3.2), picked by a 32-bit FNV-1a hash of the normalized domain modulo the list length, so the same domain always lands on the same point; shown as "unidentified" (`country` "Unknown", `confidence` "unknown"). The backend has its own small hash and does not import client code. No fallback point is placed in the central US, because the house is there and the zombie path would be almost zero length.

## Privacy

Queried domains stay local. No external lookups per query. The password stays on the backend and is never sent to the browser. The Sound module receives no domain names and makes no network requests.

## Testing strategy

Unit tests for the Pi-hole client (mock API), normalizer, mapper, and status engine. Property-based tests (PBT) for logic with clear invariants:

- **Normalizer**: idempotent (normalize twice equals once); case-insensitive; trailing dot ignored.
- **Mapper**: deterministic; always returns valid lat/lon (-90..90, -180..180) or one of the fallback points; never throws on any string; an unknown result is always one of the listed fallback points, and across a few thousand generated domains every fallback point gets used. The default dataset path resolves with no env set (`ORIGINS_FILE` is an optional override), and a startup line reports the entry count and path, never a domain.
- **Status engine**: the Threat Level never gets calmer as block rate rises; totals equal blocked + allowed.
- **Event ordering**: processing events in any order never loses or duplicates one.
- **Game score**: never exceeds the blocked total; Pi-hole totals are identical whether or not the user fires at anything.
- **Defense**: every zombie ends in exactly one terminal state (shot or detonated), never breached; the detonation point is always on the flight path, before the house, and inside the perimeter band.
- **Face selector**: the nth drawn zombie gets face n mod the face count; every face is assigned once before any repeats, in manifest order; the result is always a manifest entry.

Manual/visual checks: burst performance, reduced-motion, keyboard-only play, replay of the bundled dataset on the public URL.

## Kiro usage plan

- **Specs**: this requirements/design/tasks set drives implementation.
- **Steering docs**: `product.md` (fun-spooky tone, no trademarks, kid-safe), `tech.md` (stack, privacy rules), `structure.md` (folders, naming).
- **Hooks**: run tests and lint on save; a check that no external lookups are added to the mapper; keep README and spec in sync.
- **MCP (optional)**: a Pi-hole MCP server to inspect live data while building.
- **PBT**: mapper, normalizer, status engine as above.
- Keep a short dev log of what worked for the write-up and blog.

## Zombie faces

- Assets: transparent PNGs in `data/images/`, all normalized to the same canvas size and anchor point.
- Manifest: `data/zombie-face-manifest.json` lists each face by id and file. Code reads the manifest and never hardcodes filenames.
- Selector: `faceAt(index, faces)` returns `faces[index mod faces.length]`, where `index` is the board's launch counter for blocked zombies (`faceSeq`). No hash and no randomness. A domain does not keep a face.
- Loading: all faces are preloaded once at startup and cached. Launch never waits on the network.
- Fallback: a default face used when an image is missing or fails to load.
## Defense behavior

- Every zombie ends in exactly one terminal state: shot or detonated. There is no breach state, because a blocked DNS query cannot reach the house.
- The detonation point is chosen at launch, at random within a configurable perimeter band along the flight path. Band edges are defined in one place. Faces follow launch order (R4.5), so this randomness does not change which face a zombie gets.
- A user missile that reaches a zombie detonates it early. User fire never affects Pi-hole statistics.
- Two separate counters: Pi-hole stats (queries, blocked, allowed) and the game score (zombies shot before auto-detonation). The game score never feeds the status engine or the Threat Level.
- Hit detection uses a fixed hitbox defined in one place, independent of the sprite, so changing the art does not change gameplay.
- Config constants: perimeter band, explosion duration, flight time.
- Allowed arcs are thin, dim and pale white. Zombies are green and bright. Color is never the only cue: thickness and brightness also differ.
- Reduced motion: explosions become a simple fade.
- Crosshair: drawn on the canvas at the pointer position (or the keyboard-controlled position); it replaces the default cursor over the map only, not over the HUD, the drawer, the title or the instructions popover. Lock-on uses the same fixed hitbox as hit detection, so the crosshair and the shot always agree. Lock-on differs by shape and brightness, not color alone, and is static under reduced motion.
- Halloween mode changes only drawing: the candy corn sprite for all missiles and pumpkin buckets for allowed arcs. The hitbox, game score, detonation logic and statistics are untouched (R5.8, R4.3).

## Sound (optional)

- **Location:** a new client module, proposed as `src/client/audio/`. `structure.md` has no audio folder, so it needs a matching entry (and a mirrored `tests/client/audio/` if tests are added). Steering is not edited here.
- **Engine:** Web Audio API only. Every sound is synthesized from noise and oscillators. No audio files, no samples, no network requests (R8.6, R8.7, R9.2).
- **Start:** the audio context is created on the user's first click, tap, or key press and not before, to satisfy browser autoplay rules (R8.8). Sound is unmuted by default, so it plays from that first action unless the user mutes it (R8.4).
- **Controls:** one mute control and one volume control act on a single master level. The ambient hum has its own on/off toggle, and a separate option turns on sound for auto-detonation (R8.16), on by default. The mute control is a button on the screen (R8.4).
- **Interface:** narrow and event-based. The module can be told to start, to play one of the defined sounds by name, to set mute, volume, and the hum on or off. It is given no domain names, no events, and no zombie objects, only which sound to play.
- **Overlap:** at most 5 sound effects play at once (R8.17).
- **Connection:** the board game loop (component 7) calls the module when the user fires and when a user shot hits a zombie. Query arrivals and zombie launches make no sound. Auto-detonation makes sound only when its option is on. The module never imports from the board, and the board never reaches into the module's internals.

| Game event | Sound |
|---|---|
| The user fires: primary mouse button pressed (R5.1) | Intercept (R8.11) |
| The crosshair hits a target: a user missile reaches a zombie (R5.2) | Explosion (R8.10) |
| A zombie auto-detonates in the perimeter band (R5.3, R5.4) | None, unless the auto-detonation sound option is on; then the Explosion; the option is on by default (R8.16) |
| A query arrives, a zombie launches from its origin, or an allowed arc is drawn (R4.2, R4.3) | None (R8.15) |
| None | Launch alone (R8.9) and Intercept + Explosion (R8.12) are created but not wired to any event |

- **Reduced motion:** does not affect sound (R8.14).

## Scanlines

- A single overlay element above the map and below the crosshair, HUD and drawer, using a repeating gradient, with `pointer-events: none` (R9.3).
- Constants in one place: line spacing (about 3px), line opacity, `HUM_CYCLE_SECONDS` (20, the hum's swell cycle from R8.13, shared with the hum so bar and sound cannot drift apart), surge duration, minimum gap between flickers.
- The bar starts with the hum and pauses when the hum is toggled off. Before the first action, only the static lines show (R9.4).
- The flicker hooks into the same events that trigger the Explosion sound: a user missile reaching a zombie, and auto-detonation. It is independent of the mute control and of the auto-detonation sound option. Auto-detonation flickers are lighter than crosshair hits (R9.5).
- Reduced motion: static scanlines only (R9.6).
- No audio analysis. The visual follows the hum by a shared constant and a shared start, not by reading the audio.

## Replay speed
- `ReplaySource` takes options `speed` (default 1), `maxGapMs` (default none), `startMs` (default 0), `loop` (default false). The wait before the next event is `min(gap, maxGapMs) / speed`. Event timestamps are never rewritten, except across loop passes, where each pass is shifted forward by the replayed length plus one average gap and given unique event ids, since the board tracks zombies and auto-defense targets by id (R2.9-R2.12).
- `src/server/index.ts` reads `REPLAY_SPEED`, `REPLAY_MAX_GAP_MS` and `REPLAY_START_MS`. With `REPLAY_FILE`, it replays the file. Else with `PIHOLE_URL`, it streams live. Else it replays `data/demo-dataset.json` (`DEFAULT_DEMO_DATASET_PATH`). Both replays run with `loop` true (R2.12). The synthetic `DemoSource` is the fallback only if the dataset is missing or cannot be read (R2.1). There is no `DEMO_MODE` variable.
- Dataset format: each event holds `offsetMs`, `status` and `domain`. Today the build script keeps only blocked queries whose domain is on the origin allow-list and drops everything else, so a replay would be 100% blocked, the Threat Level would sit at 1, and there would be no allowed arcs or pumpkin buckets. The script now keeps every event except local-name and IP lookups, sets `status` from the capture, keeps the real domain only for blocked domains on the allow-list, and gives every other kept event a numbered placeholder under `.invalid` drawn from a small fixed set (for example 100 names per kind), so fallback arcs spread over the 8 fallback points instead of one. The result keeps the capture's real timing and block rate and publishes no allowed domain (R2.13).
- Build events from the dataset with a fixed anchor time, in the existing QueryEvent shape; `ReplaySource` uses `status` and no longer assumes every event is blocked. A test confirms the normalizer and mapper accept the placeholders and send them to fallback points.
- Each event's payload keeps `mode` ("live" or "replay") and gains `speed` only when the source replays a file. The synthetic fallback is also tagged "replay" and has no `speed`, so the client picks its clock from whether `speed` is present, not from `mode`. The label shows the speed beside "REPLAY" when it is above 1 (R2.7, R2.8).
- The status clock: today the board records each event at `Date.now()` (arrival) and takes every snapshot with `Date.now()`, so the window is wall-clock and a sped-up replay would cover speed x 60 s of capture. Add one status clock with two modes, chosen by whether the event payload carries `speed` (R2.7). Live and synthetic use the wall clock, unchanged. Replay records each event at its own `time` and uses the latest event's `time` as "now" for both recording and every snapshot, including the per-frame HUD snapshot. The pure status functions already take a time argument, so only their callers change. Loop passes keep time monotonic (R2.12), and an idle-gap cap shortens the wait but not the timestamps, so a long quiet stretch still drains the window when the next event arrives (R2.8, R2.9). This gets its own property test.
- After the script change, rebuild `data/demo-dataset.json` from the 4+ day capture with `scripts/build-demo-dataset.ts`. The file is committed to the repo so a clone with no Pi-hole and no capture replays it. Raw capture stays local and gitignored (R2.6). Report the file size.

## Settings dialog
- The existing controls (a fieldset in `src/client/index.html`, wired in `src/client/main.ts`) move into a dialog opened by a gear button top right (R8.18). Ids and handlers stay the same; only where the controls live changes.
- The mute button leaves the controls fieldset and stays on screen next to the gear (R8.4). The drawer toggle key is `i`; the dialog opens with `s`; Halloween mode toggles with `h`.
- Open and close, focus trap and focus return are one small module. While the dialog has focus, board key handling (arrows, Space, Enter) is off (R8.19, R8.20).
- Settings persistence is one small module that reads and writes the setting values only, with a try/catch for unavailable storage (R8.25). The client stores nothing today.

## Title, instructions and attract mode
- Arcade layout. Top center: the title text `ZWACS · Threat Level Dashboard` and an (i) `<button>` with `aria-expanded`, `aria-controls` and an accessible name such as "How to play". `#mode-label` and `#replay-clock` move down to sit directly below the title. Bottom center: the instructions popover, a small panel, not a modal dialog, so it has no focus trap (R8.26, R8.27, R8.29).
- Both elements sit above the canvas and below the drawer (z-index 2, the same as the HUD and source label). They take pointer input, so the board treats them like the HUD: entering one shows the normal cursor and hides the crosshair (R5.6). `#board { cursor: none }` stays on the canvas only.
- Open and close are pure rules beside `nextPanels` in `src/client/settings/dialog.ts`: `Panels` gains `info`, with `open-info`, `close-info` and `toggle-info` actions. Opening any of dialog, drawer or info closes the other two (R8.21).
- Key routing while the popover has focus is one pure function, like `dialogKeyRoute`: Esc closes; `i` and `s` open their panel; `h` toggles Halloween mode; arrows, Space and Enter stay on the popover and never reach the board (R8.20, R8.28). This already holds by structure: board keys listen on the canvas only (`src/client/board/board.ts:241`).
- Outside click: a document-level pointerdown outside the popover closes it and does not move focus or stop the event, so a click on the map still fires (R8.27).
- Attract mode: constants `ATTRACT_SHOW_MS` (10000), `ATTRACT_HIDE_MS` (20000) and `ATTRACT_IDLE_MS` (60000) in `src/client/tuning.ts`. One pure function of (now, attract start time, last input time, drawer or dialog open) returns whether attract mode is on and whether the popover shows, so the cycle is testable without the browser. Input is pointerdown and keydown on the document; pointermove is not input. Attract mode only opens and closes the popover through the `info` panel actions, never moves focus, and does not start audio (R8.31-R8.33).
- Reduced motion: the popover shows and hides with no transition. It never blinks, so it adds nothing to the flash budget (R8.3, R8.30, R12.4).
- The text is fixed copy. No domain, event or counter is read.

## Threat Level HUD
- Constants in `src/client/tuning.ts`: `ALERT_HOLD_MS` (2000), pulse rates (1 and 1.5 per second), max 2 per second (R6.6).
- A display-only hold: a level change must persist for `ALERT_HOLD_MS` before the pulse starts or stops. It never changes the computed level. `status.ts` has no smoothing today.
- The pulse is a CSS animation, off under reduced motion (R6.7). A shared flash budget with the Whacked! panel's cell flashes keeps the screen within 3 flashes per second (R12.4).
- A separate status element announces level changes once. No sound (R8.15).
- The hold, the pulse and the Whacked! panel's count updates and flashes run on the wall clock, not replay time (R6.6, R12.2).

## Halloween mode
- One flag, default on, read at startup, set by the `h` key, the URL parameter and the settings dialog (R9.7). All Halloween drawing sits behind it.
- Candy corn: a canvas-drawn sprite (three filled bands), rotated along the missile's heading, for user and auto-defense missiles. No image asset (R5.8).
- Pumpkin buckets: a small drawn icon on the existing allowed-arc path, under the existing cap and sampling (R4.3).

## The Whacked! panel
- One DOM element at the left edge, vertically centered between the HUD and the legend, `pointer-events: none`, below the HUD and drawer, hidden on small screens or when that space is too short. From top to bottom: the static title "Whacked!" (centered, same font as the counts, not a heading and not a live region), a grid with one cell per manifest face in manifest order (2 columns, `ceil(n / 2)` rows, about 40px faces), and the Confirmed hits count. Each cell is a face image (or the R4.8 default face) and its count, shown as exactly 3 zero-padded digits (`000` to `999`); the grid is fixed width. Code names stay as they are (`#fallen`, `src/client/fallen/`, `FALLEN_*`); only visible text, spec, comments and docs say "Whacked!" (R12.1, R12.3, R12.6).
- Input: the board's per-frame list of destroyed zombies (by user shot, auto-defense missile or perimeter detonation), each with its launch face index, never the domain (R12.2). The cell is `faceIndex mod` the face count (R4.5). A destruction with no face index adds to Confirmed hits only.
- Counts are pure functions of (state, destruction list): one array of counts, length equal to the face count, each in 0..999, incremented with rollover `(n + 1) mod 1000`, displayed zero-padded to 3 digits (`String(n).padStart(3, '0')`). A count changes `EXPLOSION_DURATION_MS` after its destruction; at that moment the cell asks the shared flash budget (`tryFlash`) for a brief flash below full white, and skips it when the budget is spent or reduced motion is on. Constants in `src/client/tuning.ts`: the rollover limit (999), the cell size, the font size (minimum 9px), and the flash peak and duration. No queue, no spacing and no crossfade, so it is tested without the browser (R12.2-R12.5).
- Confirmed hits: a counter incremented on the destruction event, independent of the status engine, the Threat Level and game score. It does not roll over (R12.7, R12.8).

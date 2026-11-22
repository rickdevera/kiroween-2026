# Design: ZWACS

DRAFT for review. **DECISION** items are not settled.

## Overview

A small web app with a thin backend that talks to Pi-hole. The browser renders the big board. The backend hides the Pi-hole password, normalizes queries, and serves demo data when no Pi-hole is set up.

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
5. **Demo source** - replays bundled synthetic data in the same event shape as the live source. A sibling **replay source** with the same interface replays a locally supplied capture file (path from an explicit env var, no default) in timestamp order at the original gaps. Raw captures stay local and gitignored.
6. **Board renderer** - world map, house marker, arcs, zombies, missiles, explosions.
7. **Game loop** - zombie lifecycle, firing, hit detection, tally.
8. **Status engine** - rolling window, DEFCON, totals.
9. **Insight panel** - side drawer overlaying the full-screen map (top domains, companies, clients, plain-language summary, selected list item details). Opened and closed by a button or a key; never by clicking a zombie.
10. **Settings** - Pi-hole URL/password, auto-detonation (on by default), motion, sound.
11. **Compact HUD** - small corner overlay showing DEFCON and Pi-hole totals, always visible.
12. **Sound module (optional)** - client-side Web Audio synthesis of the launch, explosion, intercept and ambient hum sounds. See "Sound" below.

## Data model

- `QueryEvent { id, time, domain, client, status: blocked|allowed }`
- `Origin { country, lat, lon, company?, confidence: known|unknown }`
- `Zombie { id, event, origin, state: inbound|shot|detonated }`
- `Status { windowSeconds, blockRate, defcon, totals }`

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
- **Status engine**: DEFCON never gets calmer as block rate rises; totals equal blocked + allowed.
- **Event ordering**: processing events in any order never loses or duplicates one.
- **Game score**: never exceeds the blocked total; Pi-hole totals are identical whether or not the user fires at anything.
- **Defense**: every zombie ends in exactly one terminal state (shot or detonated), never breached; the detonation point is always on the flight path, before the house, and inside the perimeter band.
- **Face selector**: same normalized domain gives the same face; the result is always a manifest entry; output is spread across the set (loose bound, not uniform).

Manual/visual checks: burst performance, reduced-motion, keyboard-only play, demo mode on the public URL.

## Kiro usage plan

- **Specs**: this requirements/design/tasks set drives implementation.
- **Steering docs**: `product.md` (fun-spooky tone, no trademarks, kid-safe), `tech.md` (stack, privacy rules), `structure.md` (folders, naming).
- **Hooks**: run tests and lint on save; a check that no external lookups are added to the mapper; keep README and spec in sync.
- **MCP (optional)**: a Pi-hole MCP server to inspect live data while building.
- **PBT**: mapper, normalizer, status engine as above.
- Keep a short dev log of what worked for the write-up and blog.

## Zombie faces

- Assets: transparent PNGs in assets/faces/, all normalized to the same canvas size and anchor point.
- Manifest: faces.json lists each face by id and file. Code reads the manifest and never hardcodes filenames.
- Selector: selectFace(normalizedDomain, faces) hashes the domain with a fixed, seed-free hash (not Math.random, not a runtime-randomized hash) and maps it to an index with modulo.
- Loading: all faces are preloaded once at startup and cached. Launch never waits on the network.
- Fallback: a default face used when an image is missing or fails to load.
## Defense behavior

- Every zombie ends in exactly one terminal state: shot or detonated. There is no breach state, because a blocked DNS query cannot reach the house.
- The detonation point is chosen at launch, at random within a configurable perimeter band along the flight path. Band edges are defined in one place. Face selection stays stable per domain, so this randomness does not change which face a domain gets.
- A user missile that reaches a zombie detonates it early. User fire never affects Pi-hole statistics.
- Two separate counters: Pi-hole stats (queries, blocked, allowed) and the game score (zombies shot before auto-detonation). The game score never feeds the status engine or DEFCON.
- Hit detection uses a fixed hitbox defined in one place, independent of the sprite, so changing the art does not change gameplay.
- Config constants: perimeter band, explosion duration, flight time.
- Allowed arcs are thin, dim and pale white. Zombies are green and bright. Color is never the only cue: thickness and brightness also differ.
- Reduced motion: explosions become a simple fade.
- Crosshair: drawn on the canvas at the pointer position (or the keyboard-controlled position); it replaces the default cursor over the map only. Lock-on uses the same fixed hitbox as hit detection, so the crosshair and the shot always agree. Lock-on differs by shape and brightness, not color alone, and is static under reduced motion.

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

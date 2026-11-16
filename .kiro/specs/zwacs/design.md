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
3. **Origin mapper** - domain -> company -> country -> coordinates, with an "unknown" fallback. Pure function, no network calls per query.
4. **Event stream** - pushes new events to the browser (polling or server-sent events).
5. **Demo source** - replays bundled synthetic data in the same event shape as the live source.
6. **Board renderer** - world map, house marker, arcs, zombies, missiles, explosions.
7. **Game loop** - zombie lifecycle, firing, hit detection, tally.
8. **Status engine** - rolling window, DEFCON, totals.
9. **Insight panel** - top domains, companies, clients, plain-language summary.
10. **Settings** - Pi-hole URL/password, auto-detonation (on by default), motion, sound.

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

## Error handling

- Pi-hole down: banner, keep last state, retry with backoff.
- Bad credentials: clear message, no retry loop.
- Burst of events: queue, cap visible objects, aggregate extras into a "horde" marker.
- Unknown domain: placed in the fallback region, shown as "unidentified".

## Privacy

Queried domains stay local. No external lookups per query. The password stays on the backend and is never sent to the browser.

## Testing strategy

Unit tests for the Pi-hole client (mock API), normalizer, mapper, and status engine. Property-based tests (PBT) for logic with clear invariants:

- **Normalizer**: idempotent (normalize twice equals once); case-insensitive; trailing dot ignored.
- **Mapper**: deterministic; always returns valid lat/lon (-90..90, -180..180) or the fallback; never throws on any string.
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

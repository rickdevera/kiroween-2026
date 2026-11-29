<!--
Copyright (c) 2025 Richard Devera. All rights reserved.
This file is part of kiroween-2026, a proprietary software product.
Unauthorized copying, distribution, or modification is strictly prohibited.
-->

---
inclusion: always
---

# Tech Steering — ZWACS

## Stack

- **Language:** TypeScript throughout (frontend and backend).
- **Frontend build:** Vite.
- **Backend runtime:** Node.js.
- **Package manager:** npm.
- **Test runner:** Vitest (matches Vite ecosystem, supports property-based tests via fast-check).
- **Linter/formatter:** ESLint + Prettier.

This is the stack chosen in `docs/execution/findings-4f2e1d9a.md` (Decision 1). Do not propose switching to Python, Webpack, or Jest without a new findings file.

## Pi-hole client

- Target: Pi-hole v6 API.
- Auth: URL and app password from environment variables (`PIHOLE_URL`, `PIHOLE_PASSWORD`). The password is never sent to the browser.
- Use the published TypeScript/JS Pi-hole v6 client where it covers auth, session, stats, and query log.

## Privacy rules — enforced, not advisory

1. **Queried domain names MUST NOT leave the backend process.** No external DNS lookups, no GeoIP API calls, no telemetry containing domain strings.
2. The origin mapper is a pure function over a local in-memory dataset. It makes zero network calls per query.
3. The Pi-hole password stays on the backend. The browser receives normalized events, never credentials.
4. These rules implement R1.5 of `.kiro/specs/zwacs/requirements.md`. Any code that sends a queried domain to an external service violates the contract.

## Map rendering

Canvas 2D with a simple equirectangular/Mercator projection (Decision 3 from findings). No D3 dependency. The world basemap is rendered once from a lightweight TopoJSON file; subsequent animation is Canvas frame draws.

## Defense mode

Both manual (click to fire) and auto-defense (toggle, default off) as per Decision 4 from findings and R5.4.

## Environment variables

| Name | Purpose |
|---|---|
| `PIHOLE_URL` | Base URL of the Pi-hole v6 instance |
| `PIHOLE_PASSWORD` | Pi-hole app password |
| `PORT` | Backend HTTP port (default 3000) |
| `REPLAY_FILE` | Path to a local capture file to replay. Wins over `PIHOLE_URL`. No default. When it and `PIHOLE_URL` are both unset, the bundled `data/demo-dataset.json` is replayed (R2.1) |
| `ORIGINS_FILE` | Path to the origin dataset. Optional. Default `data/origins.json` at the repo root (R3.6) |
| `REPLAY_SPEED` | Replay speed multiplier. Default 1, range 0.1 to 200. An invalid value logs one line and uses 1 (R2.11) |
| `REPLAY_MAX_GAP_MS` | Cap on the wait between events, applied before speed. Unset means no cap (R2.9) |
| `REPLAY_START_MS` | Start offset into the capture, in ms. Unset means 0 (R2.10) |

## No external lookups in the mapper

The linter (or a custom ESLint rule) should flag any `fetch`, `axios`, or DNS library call inside `src/mapper/`. The mapper reads only from the in-memory dataset loaded at startup.

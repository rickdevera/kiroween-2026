<!--
Copyright (c) 2025 Richard Devera. All rights reserved.
This file is part of kiroween-2026, a proprietary software product.
Unauthorized copying, distribution, or modification is strictly prohibited.
-->

# Developer packet

```yaml
kit: gated-workflow
version: 0.1.74
uuid: b7c3f8a2-5e14-4d87-b021-9c6a40d1e835
title: NORAD Zombie Defense — Phase 2 origin mapper
persona: Developer
branch: main
next: Git
depends_on: none
```

## Contract

- requirements.md (R3.1–R3.5)
- design.md (Component 3: Origin mapper; Data model: Origin; Testing strategy: Mapper PBT)
- tasks.md (Phase 2)

## Decisions already made (findings-4f2e1d9a.md)

- **DECISION 2**: Local tracker-ownership dataset. No network calls per query. Source: DuckDuckGo Tracker Radar + AdGuard companiesdb.
- **DECISION 1**: TypeScript (Node + Vite). One toolchain. `tldts` already installed for eTLD+1 key.

## Scope

### Dataset build (one-time, bundled)

1. Write a build script `scripts/build-dataset.ts` that:
   - Downloads DuckDuckGo Tracker Radar entities JSON from its public GitHub release (https://raw.githubusercontent.com/duckduckgo/tracker-radar/main/build-data/generated/entity_map.json) and AdGuard's `companiesdb` from its public release.
   - Merges them into a flat map: `domain → { company: string, country: string, lat: number, lon: number }`.
   - Country-to-coordinate mapping uses a small bundled lookup (capitals or geographic centroid — no external service).
   - Writes the result to `data/origins.json`.
   - Unknown or unmapped entries are omitted (the mapper handles fallback at runtime).
2. Add a `build:dataset` script to `package.json`: `tsx scripts/build-dataset.ts`.
3. Add `data/origins.json` to `.gitignore` (it is generated; commit only `data/origins.json.example` with 3–5 sample entries so tests can run without the full build).

### Origin mapper (src/server/mapper/mapper.ts)

Implement `mapDomain(normalizedDomain: string): Origin` per the `Origin` type in `types.ts`:

```ts
Origin { country: string, lat: number, lon: number, company?: string, confidence: 'known' | 'unknown' }
```

Rules:
- Accept a normalized domain (output of `normalizeDomain`). Do not normalize inside the mapper.
- Look up the domain in the in-memory dataset loaded from `data/origins.json` (or the example file in test).
- If found: return `{ country, lat, lon, company, confidence: 'known' }`.
- If not found: return the unknown fallback `{ country: 'Unknown', lat: 0, lon: -30, company: undefined, confidence: 'unknown' }`. (Atlantic Ocean — visible on the map, not on any landmass.)
- Never throw on any input string.
- Same input always returns the same output (deterministic/pure).
- `lat` is always in `[-90, 90]`, `lon` is always in `[-180, 180]`.

Add `Origin` to `src/server/types.ts` if not already present.

### Tests (tests/server/mapper/mapper.test.ts)

Property-based tests using `fast-check` (already installed):

1. **Deterministic**: `mapDomain(x) deep-equals mapDomain(x)` for any string.
2. **Valid coordinates**: `lat ∈ [-90, 90]` and `lon ∈ [-180, 180]` for any string input.
3. **Never throws**: `mapDomain` does not throw for any string, including empty string, very long string, Unicode, SQL injection attempts.
4. **Unknown fallback**: a domain not in the dataset returns `confidence: 'unknown'`.
5. **Known lookup**: at least one domain from the example file returns `confidence: 'known'` with correct company.

Unit examples alongside property tests.

## Out of scope

- Downloading or processing the full dataset at test time (use `data/origins.json.example`).
- Any network call inside `mapDomain`.
- Mapper calling `normalizeDomain` internally.
- Phase 3 (map renderer) and beyond.

## Response file

Write `docs/execution/packet-developer-response-b7c3f8a2.md`.

```
package:
  about: <what was asked, and what now stands, one sentence>
  comments:
    files: <paths written>
  ran:
    - <exact step, in the order you ran it>
  result: <what happened>
  recommendation: <optional>
```

End with the stop block.

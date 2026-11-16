<!--
Copyright (c) 2025 Richard Devera. All rights reserved.
This file is part of kiroween-2026, a proprietary software product.
Unauthorized copying, distribution, or modification is strictly prohibited.
-->

# Changelog

All notable changes to this project are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). There is one entry per execution uuid, newest first, dated from that uuid's source commit.

## [f4d63a0e] - 2026-11-16

Source commit `862ca80`.

### Changed

- Execution packets are no longer tracked in the repo. `docs/execution/`, `scratch/` and `*.zip` are now ignored in `.gitignore`, and the 31 packet files under `docs/execution/` were removed from the index. The files stay on disk.

## [755a0f90] - 2026-11-16

Source commit `65e0d48`.

### Changed

- Renamed the project from NORAD Zombie Defense to ZWACS in the steering files, `README.md`, `package.json`, `package-lock.json`, `src/client/index.html` and `src/server/pihole/client.ts`.
- Moved the spec files `requirements.md`, `design.md` and `tasks.md` to `.kiro/specs/zwacs/`.

## [ff8f1977] - 2026-11-15

Source commit `eee64c3`.

### Added

- Phase 3 big board in `src/client/board/`: equirectangular projection, Canvas 2D map drawn from a TopoJSON basemap (rendered once offscreen), house, zombies, arcs, horde marker, and a burst cap with queue and horde aggregation.
- Dev-only synthetic event harness, with a 400-event burst every 15 s, that runs only under `import.meta.env.DEV`.
- Client entry page `src/client/index.html` and Vite client types `src/client/vite-env.d.ts`.
- `data/world-land-110m.json`, copied from `world-atlas` 2.0.2.
- Dependencies `topojson-client` and `world-atlas`, and dev dependencies `@types/topojson-client` and `@types/topojson-specification`.
- Tests for projection, queue and draw in `tests/client/board/` (10 new tests; 66 tests pass in total).

### Changed

- `tasks.md`: 14 boxes checked for Phase 0 (except credits), Phase 1, Phase 2 and Phase 3.
- `tsconfig.json`: added `DOM` to `lib` so client code compiles.
- `tsconfig.test.json`: added an `exclude` that no longer hides test files from the ESLint parser project.

### Fixed

- Lint: removed the unused `Mock` import in `tests/server/pihole/client.test.ts`.
- Build: removed `company: undefined` from `UNKNOWN_ORIGIN` in `src/server/mapper/mapper.ts`, which caused TS2375 under `exactOptionalPropertyTypes`. `npm run lint` and `npm run build` now exit 0.

## [b7c3f8a2] - 2026-11-15

Source commit `37b9ffa`.

### Added

- Phase 2 origin mapper: `mapDomain` in `src/server/mapper/mapper.ts` looks up an in-memory dataset and returns a `known` origin on a hit or the Atlantic `unknown` fallback on a miss. It never throws and makes no network calls.
- `scripts/build-dataset.ts` and the `build:dataset` npm script, which merge DuckDuckGo Tracker Radar and AdGuard companiesdb into `data/origins.json`.
- `data/origins.json.example` with sample entries, and `data/origins.json` excluded in `.gitignore`.
- Mapper tests in `tests/server/mapper/mapper.test.ts`: 6 unit examples and 5 property-based tests (56 tests pass in total).

## [4f2e1d9a] - 2026-11-14

Source commit `d5b08ab`.

### Added

- Phase 0 scaffold: steering files (`product.md`, `tech.md`, `structure.md`), `LICENSE`, `README.md`, `package.json`, TypeScript, Vite, Vitest, ESLint and Prettier configuration, `.env.example` and `.gitignore`.
- Phase 1 Pi-hole v6 client, demo event source, and query normalizer under `src/server/`, with shared types and a backend entry point.
- Tests for the Pi-hole client, demo source and normalizer (45 tests pass).

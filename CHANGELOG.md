<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->

# Changelog

All notable changes to this project are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). There is one entry per execution uuid, newest first, dated from that uuid's source commit.

## [f0298c53] - 2026-11-30

Source commit `00642c4`.

### Added

- Panel placement. New pure module `src/client/fallen/layout.ts`: `fallenTop` centers the panel between the HUD and the legend and pushes it down when the title or the top-right buttons reach over its column. `unionBox` gives the instructions popover one box to stay clear of, covering the panel and the legend.
- Constants in `src/client/tuning.ts`: `FALLEN_COUNT_MAX` (999), `FALLEN_CELL_PX` (40) and `FALLEN_FONT_PX` (9).
- Tests: `tests/client/fallen/layout.test.ts` and `tests/client/fallen/panel.test.ts`.

### Changed

- The Fallen panel is now the Whacked! panel, a face matrix (R12). With Halloween mode on, it shows the title "Whacked!", a 2-column grid with one cell per manifest face in manifest order, and the Confirmed hits count. Each cell shows its face, or the default face, and a hit count of exactly 3 digits. A count starts at `000` when the board starts, goes up by 1 when the explosion of a zombie with that face finishes, and shows `000` after `999`. A destroyed zombie with no face adds to Confirmed hits only. Confirmed hits counts at once and does not roll over. The counts keep counting with Halloween mode off.
- A cell whose count changes flashes briefly, below full white, when the flash budget it shares with the HUD pulse allows. It does not flash under reduced motion or while the panel is hidden.
- The panel sits at the left edge, 12px in, with about 40px faces and 9px text. It is hidden when the space between the HUD and the legend is too short, and not shown on a window 700px wide or less or 420px high or less. It does not take pointer input. The instructions popover stays clear of the panel and the legend.
- Code names stay as they are (`#fallen`, `src/client/fallen/`, `FALLEN_*`). Visible text, spec, comments and docs say "Whacked!".
- `tests/client/fallen/timing.test.ts` is rewritten for the counts, and `tests/client/board/halloween.test.ts` uses the new panel API.
- `.kiro/specs/zwacs/`: RFE-005 and RFE-006 are merged into `requirements.md` R12, `design.md` and `tasks.md`. `tasks.md` lines 111 and 112 are checked.

### Removed

- The face queue, the spacing between faces, the crossfade, the hold and the fade out, and their constants `FALLEN_QUEUE_CAP`, `FALLEN_MAX_LAG_MS`, `FALLEN_MIN_SPACING_MS`, `CROSSFADE_MS` and `FALLEN_HOLD_MS`.
- The `#corner-left` wrapper in `src/client/index.html`. The panel and the legend are each positioned on their own.

### Known gaps

- Not run in a browser by the Developer session: the panel placement, the 9px text, the cell flash and the panel height on short screens. `npm test` (561 tests), `npm run lint` and `npm run build` pass.

## [99311ce6] - 2026-11-29

Source commit `d8de2a1`.

### Added

- Title and instructions. The board shows `ZWACS · Threat Level Dashboard` at the top center with an (i) button, and the source label and replay clock directly below it. The (i) button opens a how-to-play popover at the bottom center by click, Enter or Space. Esc or a second activation closes it and returns focus to (i). A click outside closes it, and a map click that closes it also fires. Only one of the drawer, the settings dialog and the popover is open at a time. New `src/client/settings/info.ts`.
- Attract mode. From page load, the popover shows for 10 s and hides for 20 s, and repeats. A click, tap or key press ends it, and it starts again after 60 s with no input. It never moves focus or starts audio. New `src/client/settings/attract.ts` and the `ATTRACT_SHOW_MS`, `ATTRACT_HIDE_MS` and `ATTRACT_IDLE_MS` constants in `src/client/tuning.ts`.
- Source selection. New pure `selectSource` in `src/server/demo/select.ts`: `REPLAY_FILE`, else `PIHOLE_URL` live, else the bundled `data/demo-dataset.json`, else the synthetic fallback. An empty value counts as unset.
- Favicon. An original zombie-head SVG icon, `src/client/public/favicon.svg`, linked from `src/client/index.html`.
- Tests: `tests/server/demo/select.test.ts`, `tests/client/settings/attract.test.ts`, `tests/client/settings/info.test.ts`, and new cases in the HUD, status, prefs, stream and dialog tests.

### Changed

- The alert level is now called Threat Level, because the hackathon rules do not allow trademarked names. The HUD reads `Threat Level n: LABEL`, from `Threat Level 5: CALM` to `Threat Level 1: CRITICAL`, and a level change is announced once with no prefix. Code names changed to match (`threatLevel`, `threatLevelFor`, `threatLevelLabel` and the `THREAT_LEVEL_*` constants). Thresholds, the hold and the pulse are unchanged.
- One replay mode. Demo mode, its environment variable and the DEMO MODE label are removed. Every replay, whether a capture file, the bundled dataset or the synthetic fallback, shows **REPLAY**, with the speed beside it above 1 (for example **REPLAY 20x**). Live mode has no label. Event modes are `live` and `replay` only. The `[demo]` log tag is now `[replay]`. An old `.env` that still sets the demo-mode variable is ignored, so with `PIHOLE_URL` set it now starts live.
- `.env.example`: `PIHOLE_URL` is commented out, so a fresh `.env` replays the bundled dataset. To replay it while `.env` sets `PIHOLE_URL`, run `PIHOLE_URL= npm run dev:server` or comment the line out.
- Auto-defense is off by default. A stored choice still wins. Zombies still detonate in the perimeter band with it off.
- The board's score line reads `Your hits <n>`, apart from Confirmed hits in the Whacked! panel.
- `package.json`: the description no longer names a trademark.
- `.kiro/specs/zwacs/tasks.md`: checked the Phase 5g demo-mode removal line and the three Phase 5k lines.

### Known gaps

- Not run in a browser by the Developer sessions: the REPLAY label, the HUD text and announcement, the title layout at several widths, the popover keys and focus, attract timing in real time, auto-defense in a fresh profile, the `Your hits` line and the favicon. The human regression covers them. `npm test` (537 tests), `npm run lint` and `npm run build` pass.
- The synthetic fallback branch was not started; it is covered by tests.
- A browser may still request `/favicon.ico`.

## [081bbb20] - Unreleased

Source commit not yet recorded. This entry also covers the Phase 5d layout work from uuid 81a5e5b8.

### Added

- Full-screen map. The board fills the viewport and is cropped to cover, centered. Pointer positions are mapped back to canvas coordinates. New pure module `src/client/board/fit.ts`.
- Corner HUD. A button in the corner shows the alert level and totals and opens the drawer. The canvas score and auto-defense lines are drawn at the visible top-left, below the button. New `src/client/status/hud.ts`, plus `boardLines` in `src/client/status/status.ts`.
- Insight drawer. The insight panel is now a right-side drawer. It opens with the HUD button or the `i` key and closes with its Close button, `i` or Esc. Opening moves focus into the drawer, and closing returns focus to where it was (or to the canvas). The slide is off under reduced motion. New `src/client/insights/drawer.ts`. Details show when a list item is selected.
- Crosshair with lock-on. The crosshair follows the pointer over the map. When the pointer is not over the map, arrow keys move it, and Space or Enter fires at it. It locks on to inbound blocked zombies within the hit radius, drawn as brackets with a center dot, a higher alpha and a heavier line (static under reduced motion). The normal cursor is hidden over the canvas only, and returns over the HUD, drawer and controls. New `src/client/board/crosshair.ts`.
- Tests: `tests/client/board/fit.test.ts`, `tests/client/board/crosshair.test.ts`, `tests/client/insights/drawer.test.ts`, `tests/client/status/hud.test.ts`.

### Changed

- A click or tap on a zombie now only fires. It no longer selects the zombie, opens the drawer or moves focus. The select path (`setOnSelect`, the drawer `select` action and `showId` in the panel) is removed.
- The canvas `aria-label` no longer says it selects a zombie.
- `.kiro/steering/tech.md`: added the `REPLAY_FILE` row to the environment variables table.
- `.kiro/specs/zwacs/tasks.md`: checked the Phase 5d full-screen map and layout rework lines.
- Prettier reformatted `src/server/demo/source.ts`, `src/server/mapper/mapper.ts` and `src/server/types.ts` (whitespace only).

### Known gaps

- Not run in a browser: resize, pointer hand-off between map and HUD, cursor hiding, lock-on look, focus after a click, drawer open and close, and reduced motion. `npm test` (228 tests), `npm run lint` and `npm run build` pass.
- With crop, the keyboard crosshair can sit in the cropped, off-screen part of the map.
- `#controls` stays top right and is covered while the drawer is open.

## [5c787b10] - Unreleased

Source commit not yet recorded.

### Added

- Replay mode. Set `REPLAY_FILE=<path>` to play a local capture file (the `capture.jsonl` format written by capture mode) through the backend instead of the live or synthetic source. When `REPLAY_FILE` is set it takes precedence over the live and synthetic sources. The variable is listed, commented out, in `.env.example`.
- Order and pacing. Records are sorted by `time` (records with equal times keep file order). The first event is emitted at once, then each later event is emitted after its original gap from the one before. Replay plays the file once and then stops. Records with `piholeStatus` set are dropped.
- Startup errors. A missing, empty or all-malformed file prints a `[replay] <message>` line and exits with code 1. There is no fallback to the synthetic source.
- Console output: one `[replay] Starting replay of <file>: <n> events.` line, then one `[replay]` line per event.
- Replay never writes a capture file. `CAPTURE_MODE` is not read in replay mode.
- New source `src/server/demo/replay.ts` and tests in `tests/server/demo/replay.test.ts`.

### Known gaps

- The browser does not yet get a replay label, and the "Replay mode" box in `tasks.md` stays unchecked. A later uuid adds the transport and the client label (R2.5).

## [20d5bf0c] - Unreleased

Source commit not yet recorded.

### Added

- Capture mode. Set `CAPTURE_MODE=true` to append each live query to `data/capture/capture.jsonl` (default `false`). Live mode only; the synthetic source never writes a capture file. Each line is one JSON record with `id`, `time`, `domain`, `client`, `status` and `piholeStatus`. Records whose `id` is already in the file are skipped, including after a restart. `data/capture/` is ignored in `.gitignore`.
- With capture on, the per-event `[live]` console lines are replaced by one line per minute: `[capture] last minute: <n> new, <total> total`.
- Capture summary script. `npm run capture:summary [-- path]` reads the capture file and prints the blocked and allowed ratio (overall and per local hour), status breakdown, peak queries per minute and per second, bursts, distinct blocked domains, top domains, top blocked domains, top clients and origin mapper coverage.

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

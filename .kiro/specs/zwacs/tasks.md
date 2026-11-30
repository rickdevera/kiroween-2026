# Tasks: ZWACS

DRAFT. Order follows the core build first, sound before ship, hardware last. About 20 days to the Dec 4, 2026 deadline.

## Phase 0: Setup
- [x] Create public GitHub repo with open-source license and README stub
- [x] Commit `.kiro/` (specs, steering, hooks); confirm it is not in `.gitignore`
- [x] Write steering docs: product, tech, structure
- [x] Decide stack, mapping source, defense style (see design.md decisions)
- [ ] Request Kiro credits (deadline Dec 1, 12 pm PT)

## Phase 1: Data in
- [x] Pi-hole client: auth, poll, classify blocked/allowed (R1)
- [x] Error handling and reconnect (R1.3, R1.4)
- [x] Demo data: generate synthetic recorded queries (R2)
- [x] Demo source with the same event shape as live

## Phase 2: Origin mapping
- [x] Domain normalizer + property-based tests (R3.4)
- [x] Local domain -> company -> country dataset (R3.1)
- [x] Mapper with unknown fallback + property-based tests (R3.2, R3.3, R3.5)

## Phase 3: Big board
- [x] World map + house marker (R4.1)
- [x] Zombie launches and allowed arcs (R4.2, R4.3)
- [x] Burst handling and object cap (R4.4)

## Phase 4: Defense and status
- [x] Click-to-fire missiles, hit detection, tally (R5.1, R5.2)
- [x] Breach handling (R5.3)
- [x] Auto-defense toggle if kept (R5.4)
- [x] Status engine: rolling window, Threat Level + property-based tests (R6)

## Phase 4b: Defense rework
- [x] Remove breach handling and stats; add the perimeter detonation state (R5.3)
- [x] Auto-detonate each zombie at a random point in the perimeter band (R5.4)
- [x] Manual fire becomes optional early detonation with no effect on block stats; fixed hitbox in one place (R5.1, R5.2)
- [x] Game score counts zombies shot before auto-detonation, kept separate from Pi-hole stats (R5.5, R6.2)
- [x] Pale-white thin, dim arcs for allowed queries; green zombies (R4.2, R4.3)
- [x] Explosion animation and reduced-motion fade (R8.3)
- [x] Property-based tests: every zombie ends shot or detonated, never breached; detonation point is always on the path, before the house, inside the band (R5.3, R5.4)
- [x] Property-based tests: game score never exceeds the blocked total; Pi-hole totals are unchanged by user fire (R5.5, R6.2)

## Phase 5: Insight and polish
- [x] Insight panel and plain-language summary (R7)
- [x] Accessibility: keyboard, contrast, reduced motion (R8)
- [x] Theme pass: phosphor look, original zombie art, no trademarks (R9)
- [x] Replace the HORDE marker with sampled drawing under the cap; totals unchanged (R4.4)
- [x] Zombie faces: add manifest and assets, write faceAt (launch order), preload and cache, render on launch, add fallback (R4.5–R4.8)
- [x] Property-based tests for faceAt: every face is assigned once in manifest order before any repeats, and the result is always a manifest entry (R4.5, R4.6, R4.7)

## Phase 5b: Real-data tuning
- [x] Capture mode: log live Pi-hole queries to a local, gitignored file under `data/capture/` (QueryEvent shape, keeps Pi-hole status, no duplicates, survives restarts)
- [ ] Run the capture for 24 hours on a normal weekday
- [x] Summary script: blocked/allowed ratio overall and per hour, status breakdown, peak rates and bursts, distinct blocked domains, top domains and clients, origin-mapper coverage
- [x] Set Threat Level thresholds from the real block-rate range (R6.1)
- [x] Set the on-screen cap and sampling rate for zombies and allowed arcs (R4.4)
- [x] Extend the origin dataset for common unmapped tracker domains (R3.1)
- [x] Replay mode: load a capture file from `data/capture/` through a replay source with the same interface as the demo source, in timestamp order at original gaps, labeled as a replay (R2.5, R2.6)
- [x] Build a sanitized realistic demo dataset (blocked tracker domains and timing only, no client names or personal allowed domains); done before the Phase 6 deploy (R2)

## Phase 5d: Layout rework
- [x] Full-screen map; compact corner HUD (small text) always showing the Threat Level and totals; insight panel becomes a right-side drawer that overlays the map, opened and closed by a button or a key (Esc closes); clicking a zombie only fires a missile and does not open the drawer; no animation under reduced motion (R4.1, R6.4, R7.4, R8.5)
- [x] Crosshair: follows the pointer over the map, lock-on over a zombie hitbox, keyboard-movable and fireable, normal cursor over HUD and drawer (R5.6, R5.7, R8.2)

## Phase 5e: Sound
- [x] Sound: client sound module in `src/client/audio/`; Web Audio context created on the first click, tap, or key press; synthesized only, no audio files or network requests; at most 5 sound effects at once (R8.6, R8.7, R8.8, R8.17, R9.2)
- [x] Sound: mute button on the screen and volume control, default unmuted (R8.4)
- [x] Sound: Launch, created but not wired (R8.9)
- [x] Sound: Explosion (R8.10)
- [x] Sound: Intercept (launch, then explosion with glass-break and sizzle) and Intercept + Explosion (created but not wired) (R8.11, R8.12)
- [x] Sound: ambient hum with its own on/off toggle (R8.13)
- [x] Sound: option to play sound on auto-detonation, default on (R8.16)
- [x] Sound: wire the board game loop: Intercept when the user fires, Explosion when a user shot hits a zombie, no sound for query arrivals or zombie launches, Explosion on auto-detonation only when the option is on; confirm reduced motion does not change sound (R8.10, R8.11, R8.14, R8.15, R8.16)
- [x] Scanlines: high-contrast overlay on the map layer, rolling bar synced to the hum cycle, flicker on Explosion events, reduced-motion fallback (R9.3–R9.6)
- [x] Sound: raise the ambient hum level by 2 dB (R8.13)

## Phase 5f: Mapper dataset fix
- [ ] Mapper dataset load line: print the entry count and path, or a warning when the dataset has 0 entries or cannot be read; update the fallback-distance test to the 10-degree rule (R3.2, R3.6, R3.7)

## Phase 5g: Replay speed
- [x] `ReplaySource` options speed, maxGapMs, startMs, loop; env vars `REPLAY_SPEED`, `REPLAY_MAX_GAP_MS`, `REPLAY_START_MS`; invalid speed logs one line and uses 1 (R2.4, R2.9-R2.12)
- [x] With no Pi-hole set, replay the bundled sanitized dataset at the env speed; the synthetic generator is the fallback only (R2.1)
- [x] Remove `DEMO_MODE` and the DEMO label: source rule `REPLAY_FILE`, else `PIHOLE_URL` live, else the bundled dataset; REPLAY is the only replay label, synthetic fallback included; mode values "live" and "replay" only; server log tag `[replay]`; `PIHOLE_URL` commented out in `.env.example` (R2.1, R2.2, R2.5, R2.7)
- [x] Replay loops, for the bundled dataset and for a capture file (R2.12)
- [x] Add `REPLAY_SPEED`, `REPLAY_MAX_GAP_MS` and `REPLAY_START_MS` to the environment variable table in `.kiro/steering/tech.md`
- [x] Event payload carries `speed` only for replay sources; the client shows it beside the REPLAY label when above 1, and picks the status clock from whether `speed` is present (R2.7, R2.8)
- [x] Status clock: in replay, record each event at its own timestamp and use the latest event's timestamp as "now" for recording and every snapshot; live and synthetic keep the wall clock (R2.8, R6.1)
- [x] Property-based tests: for any speed, order and original timestamps are unchanged; the block rate and Threat Level after each event equal those at 1x; live and synthetic behavior is unchanged; the wait equals min(gap, maxGap) / speed; looped passes never move time backward; the start offset skips exactly the earlier events (R2.4, R2.8-R2.12)
- [x] Dataset format: add `status` to each event; the build script keeps every event except local-name and IP lookups, keeps real domains only for blocked allow-listed domains, and uses numbered `.invalid` placeholders for the rest (R2.13)
- [x] Tests for the build script: no real allowed domain, no unlisted blocked domain and no client name in the output; the dataset's block rate matches the capture's; placeholders reach fallback points through the normalizer and mapper (R2.6, R2.13)
- [x] Rebuild `data/demo-dataset.json` from the 4+ day capture and commit it; raw capture stays local and gitignored; report the file size (R2.6, R2.13)

## Phase 5h: Settings dialog
- [x] Gear button top right; move the display and sound controls into a centered dialog; mute leaves the fieldset and sits beside the gear; `s` opens it (R8.4, R8.18)
- [x] Focus trap, Esc closes, focus returns, dialog label; board keys off while the dialog has focus (R8.19, R8.20)
- [x] One of drawer and dialog open at a time; normal cursor over the dialog; board keeps running; no animation under reduced motion (R8.21-R8.23)
- [x] Gear click counts as the first audio action (R8.24)
- [x] Remember setting values in browser storage; URL parameter overrides; unavailable storage falls back to defaults (R8.25)
- [x] Tests: every control behaves as before; Space and Enter inside the dialog never fire a missile; stored values hold only settings (R5.1, R8.20, R8.25)

## Phase 5i: Threat Level
- [x] HUD label "Threat Level n: LABEL" and a non-color cue at levels 2 and 1 (R6.5)
- [x] HUD pulse with the display-only hold, at most 2 per second, off under reduced motion, no sound, one polite announcement per level change (R6.6, R6.7, R8.15)
- [x] Property-based tests: the pulse rate never exceeds the limit; the hold never changes the computed level; a higher block rate never gives a calmer level (R6.3, R6.6, R6.7)

## Phase 5j: Halloween additions
- [x] Halloween mode flag: default on; `h` key, URL parameter and settings dialog (R9.7, R9.8, R8.2)
- [x] Candy corn for all missiles; hitbox, detonation, score and explosion unchanged (R5.8)
- [x] Board: a per-frame list of destroyed zombies, each with its launch face, for user shots, auto-defense hits and perimeter detonations (R12.2)
- [x] The Whacked! panel: title "Whacked!" above a face matrix at the left edge, vertically centered between HUD and legend; one cell per manifest face with its own hit count shown as 3 zero-padded digits, rolling over after 999 to 000; fixed width; about 40px faces and 9px text (minimum); brief cell flash from the shared budget, none under reduced motion; hidden on small or short screens; clear of HUD, top-right buttons, drawer, title, popover and legend; code names stay `fallen` (R12.1-R12.7, R12.9)
- [x] Property-based tests for the panel counts: every destruction with a face index adds 1 to exactly one cell; each count stays in 0..999 and the count after 999 is 0; each shown count is exactly 3 digits, `000` to `999`; the cell count equals that face's destructions mod 1000; Confirmed hits equals all destructions; a cell flashes only when the budget allows and never under reduced motion; flashes plus HUD pulses never exceed 3 per second; the counts never change Pi-hole totals, game score or Threat Level (R12.2-R12.5, R12.7, R12.8)
- [x] Property-based test: Halloween mode and the panel never change Pi-hole totals, game score or Threat Level (R5.5, R6.2, R12.8)
- [x] Pumpkin buckets under the existing cap, distinct from zombies without relying on color alone (R4.3)

## Phase 5k: Title, instructions and attract mode
- [x] Title `ZWACS · Threat Level Dashboard` and (i) button at the top center, source label and replay clock moved below it; instructions popover at the bottom center with the R8.26 text; Tab reach, Enter and Space open, Esc and a second activation close and return focus, outside click closes without moving focus and a map click still fires; normal cursor over title and popover; one of drawer, dialog and popover open at a time; no animation and no blinking; clear of HUD, top-right buttons, the Whacked! panel and drawer (R5.6, R8.21, R8.26-R8.30)
- [x] Attract mode: on page load show the popover 10 s, hide 20 s, repeat; a click, tap or key ends it; 60 s with no input starts it again; never moves focus, never starts audio, waits while the drawer or dialog is open; wall clock; all source modes (R8.31-R8.33)
- [x] Tests: the overlay rule with three panels; popover key routing never fires or moves the crosshair; an outside click on the map closes the popover and fires; the popover text names no domain; the attract cycle timing, end on input, restart after idle, no open while drawer or dialog is open, pointer movement is not input (R5.6, R8.20, R8.21, R8.26-R8.33)

## Phase 6: Ship
- [ ] Deploy public demo (bundled dataset replay, no Pi-hole) (R2.3, R10.2)
- [ ] README: install, run against Pi-hole, license notes (R10.1)
- [ ] Record demo video under 3 minutes: show the live board, shoot zombies, show insights
- [ ] Kiro write-up: specs, steering, hooks, PBT, MCP (as used)
- [ ] Submit on Devpost before Dec 4, 2:00 pm PT
- [ ] Optional: blog post, social post (#KiroweenHackathon26 at the start)

## Optional stretch (only after Phase 6 is safe)
- [ ] AtomS3 as mouse: tilt to pan, touch button to launch (H1)
- [ ] AtomS3 HUD screen: Threat Level and zombie count (H2)
- [ ] Atom Lite BLE sightings and LED status (H3)
- [ ] Pumpkin skin
- [ ] Voice launch (H5)
- [ ] Traffic Simulator: verify which client IP Pi-hole logs for a container; pick the identification method (R11.7)
- [ ] Traffic Simulator: Playwright script that visits seeds, waits for load, follows random links to depth, random delay, duration or continuous (R11.4, R11.5)
- [ ] Traffic Simulator: Dockerfile on the official Playwright image; compose file with explicit `dns:` (R11.1, R11.3)
- [ ] Traffic Simulator: seed list mixing ad-heavy and clean sites (R11.5)
- [ ] Traffic Simulator: capture and summary script can filter simulator traffic out of the demo dataset (R11.7, R11.8)
- [ ] Traffic Simulator: confirm ZWACS runs unchanged with the add-on absent (R11.2)
- [ ] Traffic Simulator: README section for the add-on
- [ ] Traffic Simulator image: verify the Playwright base image supports arm64; multi-arch build (amd64 + arm64) if needed (R11.9)
- [ ] Traffic Simulator: config from mounted file or env vars, nothing baked in (R11.10)
- [ ] Traffic Simulator: limit to one browser and 1-2 pages; test on the Pi 4B (R11.11)
- [ ] Traffic Simulator: one instance per machine with its own seed profile; confirm each shows as a separate client in the Pi-hole log (R11.12)

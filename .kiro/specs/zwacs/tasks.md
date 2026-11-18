# Tasks: ZWACS

DRAFT. Order follows the core build first, hardware and sound last. About 20 days to the Dec 4, 2026 deadline.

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
- [x] Status engine: rolling window, DEFCON + property-based tests (R6)

## Phase 4b: Defense rework
- [x ] Remove breach handling and stats; add the perimeter detonation state (R5.3)
- [x ] Auto-detonate each zombie at a random point in the perimeter band (R5.4)
- [x ] Manual fire becomes optional early detonation with no effect on block stats; fixed hitbox in one place (R5.1, R5.2)
- [ x] Game score counts zombies shot before auto-detonation, kept separate from Pi-hole stats (R5.5, R6.2)
- [x ] Pale-white thin, dim arcs for allowed queries; green zombies (R4.2, R4.3)
- [ x] Explosion animation and reduced-motion fade (R8.3)
- [x ] Property-based tests: every zombie ends shot or detonated, never breached; detonation point is always on the path, before the house, inside the band (R5.3, R5.4)
- [x ] Property-based tests: game score never exceeds the blocked total; Pi-hole totals are unchanged by user fire (R5.5, R6.2)

## Phase 5: Insight and polish
- [ x] Insight panel and plain-language summary (R7)
- [x] Accessibility: keyboard, contrast, reduced motion (R8)
- [ x] Theme pass: phosphor look, original zombie art, no trademarks (R9)
- [x] Replace the HORDE marker with sampled drawing under the cap; totals unchanged (R4.4)
- [x ] Zombie faces: add manifest and assets, write selectFace, preload and cache, render on launch, add fallback (R4.5–R4.8)
- [x ] Property-based tests for selectFace: same domain gives same face, result is always a manifest entry, and the output is spread across the set (R4.6, R4.7)

## Phase 5b: Real-data tuning
- [ ] Capture mode: log live Pi-hole queries to a local, gitignored file under `data/capture/` (QueryEvent shape, keeps Pi-hole status, no duplicates, survives restarts)
- [ ] Run the capture for 24 hours on a normal weekday
- [ ] Summary script: blocked/allowed ratio overall and per hour, status breakdown, peak rates and bursts, distinct blocked domains, top domains and clients, origin-mapper coverage
- [ ] Set DEFCON thresholds from the real block-rate range (R6.1)
- [ ] Set the on-screen cap and sampling rate for zombies and allowed arcs (R4.4)
- [ ] Extend the origin dataset for common unmapped tracker domains (R3.1)
- [ ] Build a sanitized realistic demo dataset (blocked tracker domains and timing only, no client names or personal allowed domains); done before the Phase 6 deploy (R2)

## Phase 6: Ship
- [ ] Deploy public demo (demo mode) (R2.3, R10.2)
- [ ] README: install, run against Pi-hole, license notes (R10.1)
- [ ] Record demo video under 3 minutes: show the live board, shoot zombies, show insights
- [ ] Kiro write-up: specs, steering, hooks, PBT, MCP (as used)
- [ ] Submit on Devpost before Dec 4, 2:00 pm PT
- [ ] Optional: blog post, social post (#KiroweenHackathon26 at the start)

## Optional stretch (only after Phase 6 is safe)
- [ ] Sound effects (own synthesized audio; mute by default)
- [ ] AtomS3 as mouse: tilt to pan, touch button to launch (H1)
- [ ] AtomS3 HUD screen: DEFCON and zombie count (H2)
- [ ] Atom Lite BLE sightings and LED status (H3)
- [ ] Pumpkin skin
- [ ] Voice launch (H5)

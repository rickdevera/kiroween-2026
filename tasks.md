# Tasks: NORAD Zombie Defense

DRAFT. Order follows the core build first, hardware and sound last. About 20 days to the Dec 4, 2026 deadline.

## Phase 0: Setup
- [ ] Create public GitHub repo with open-source license and README stub
- [ ] Commit `.kiro/` (specs, steering, hooks); confirm it is not in `.gitignore`
- [ ] Write steering docs: product, tech, structure
- [ ] Decide stack, mapping source, defense style (see design.md decisions)
- [ ] Request Kiro credits (deadline Dec 1, 12 pm PT)

## Phase 1: Data in
- [ ] Pi-hole client: auth, poll, classify blocked/allowed (R1)
- [ ] Error handling and reconnect (R1.3, R1.4)
- [ ] Demo data: generate synthetic recorded queries (R2)
- [ ] Demo source with the same event shape as live

## Phase 2: Origin mapping
- [ ] Domain normalizer + property-based tests (R3.4)
- [ ] Local domain -> company -> country dataset (R3.1)
- [ ] Mapper with unknown fallback + property-based tests (R3.2, R3.3, R3.5)

## Phase 3: Big board
- [ ] World map + house marker (R4.1)
- [ ] Zombie launches and allowed arcs (R4.2, R4.3)
- [ ] Burst handling and object cap (R4.4)

## Phase 4: Defense and status
- [ ] Click-to-fire missiles, hit detection, tally (R5.1, R5.2)
- [ ] Breach handling (R5.3)
- [ ] Auto-defense toggle if kept (R5.4)
- [ ] Status engine: rolling window, DEFCON + property-based tests (R6)

## Phase 5: Insight and polish
- [ ] Insight panel and plain-language summary (R7)
- [ ] Accessibility: keyboard, contrast, reduced motion (R8)
- [ ] Theme pass: phosphor look, original zombie art, no trademarks (R9)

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

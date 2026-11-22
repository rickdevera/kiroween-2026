# Requirements: ZWACS

DRAFT for review. Items marked **DECISION** are open.

## Introduction

ZWACS is a Pi-hole companion that shows home network activity as a WarGames-style big board. Blocked DNS queries launch as zombies from the tracker company's home country toward the user's house. The user intercepts them. Allowed queries appear as quiet pale-white arcs. Every zombie is destroyed before it reaches the house, which shows Pi-hole doing its job; the user can also shoot zombies down early. Tone: fun spooky, not creepy. Category: Resurrection (Kiroween 2026).

Primary user: a Pi-hole owner who wants to see and understand what their network is blocking.

## Glossary

- **Zombie**: a blocked DNS query, drawn as an incoming launch.
- **Arc**: an allowed DNS query, drawn as a thin, dim, pale-white outbound line.
- **Perimeter**: the defense band around the house where zombies detonate.
- **Origin**: the country/location assigned to a domain.
- **DEFCON**: a 1-5 status level derived from the recent block rate.
- **Demo mode**: replayed recorded data, no Pi-hole needed.

## Requirements

### R1. Pi-hole data ingest
**User story:** As a Pi-hole owner, I want the app to read my live queries so the board reflects my network.

1. WHEN the user supplies a Pi-hole v6 URL and app password, THE SYSTEM SHALL authenticate and poll recent queries.
2. WHEN a query is returned, THE SYSTEM SHALL classify it as blocked or allowed using Pi-hole's status field.
3. IF Pi-hole is unreachable or authentication fails, THEN THE SYSTEM SHALL show a clear status message and keep running without crashing.
4. WHEN connection is restored, THE SYSTEM SHALL resume without a restart.
5. THE SYSTEM SHALL NOT send queried domain names to any external service. **DECISION:** confirm local-only lookup (see R3).

### R2. Demo mode
**User story:** As a judge or visitor without Pi-hole, I want to try the app anyway.

1. WHEN no Pi-hole is configured, THE SYSTEM SHALL start in demo mode using bundled, synthetic recorded data.
2. THE SYSTEM SHALL label demo mode visibly.
3. THE SYSTEM SHALL be fully usable and testable in demo mode through a public URL.
4. WHERE recorded data is replayed, THE SYSTEM SHALL support a speed multiplier that changes only when zombies appear. Totals and rates SHALL be computed from the original event timestamps and SHALL NOT change with speed.
5. WHERE a capture file is supplied, THE SYSTEM SHALL replay it in the same event shape as live, in timestamp order and with original timestamps, and SHALL label the board visibly as a replay.
6. THE SYSTEM SHALL NOT bundle or commit raw capture files; they stay local and gitignored. The public demo SHALL use only the sanitized dataset.

### R3. Origin mapping
**User story:** As a user, I want each zombie to come from a plausible place.

1. WHEN a blocked domain is received, THE SYSTEM SHALL map it to an origin via a local dataset (domain to company to country).
2. IF a domain has no mapping, THEN THE SYSTEM SHALL assign an "unknown" origin on land, chosen from a fixed list of 8 fallback points by a deterministic hash of the normalized domain (32-bit FNV-1a, modulo the list length), computed in-process with no network call. The points are: North America 56.0, -106.0 (central Canada); South America -10.0, -55.0 (interior Brazil); Europe 51.0, 10.0 (Germany); Africa 8.0, 20.0 (Central Africa); Russia 60.0, 90.0 (Siberia); China 35.0, 103.0 (central China); India 22.0, 79.0 (central India); Oceania -25.0, 134.0 (central Australia). The origin keeps `country` "Unknown" and `confidence` "unknown", so it is shown as "unidentified". Every fallback point SHALL differ from the house (39.8, -98.6) by at least 10 degrees of latitude or of longitude (either is enough).
3. THE SYSTEM SHALL return the same origin for the same domain every time.
4. THE SYSTEM SHALL normalize domains (case, trailing dot, subdomains) before lookup.
5. The origin SHALL always be a valid map coordinate.
6. THE SYSTEM SHALL load the origin dataset from the file named by `ORIGINS_FILE` when it is set, and otherwise from `data/origins.json` at the repo root, whatever the working directory or build output folder.
7. WHEN the origin dataset loads, THE SYSTEM SHALL print one startup line with the entry count and the path. IF the dataset has 0 entries or cannot be read, THEN the line SHALL say so and suggest running `npm run build:dataset` or setting `ORIGINS_FILE`, and SHALL state that unknown domains will use the fallback points. The line SHALL NOT contain any domain name.
**DECISION:** mapping source (tracker-ownership dataset vs upstream IP geolocation).

### R4. Big-board map
**User story:** As a user, I want a world map that looks like a command center.

1. THE SYSTEM SHALL render a world map that fills the entire viewport, with the user's house marked.
2. WHEN a blocked query arrives, THE SYSTEM SHALL launch a green zombie from its origin toward the house.
3. WHEN an allowed query arrives, THE SYSTEM SHALL draw a thin, dim, pale-white arc from the house.
4. THE SYSTEM SHALL cap on-screen objects and draw a representative sample during bursts, with no summary marker. Pi-hole totals SHALL stay exact.
5. WHEN a zombie launches, THE SYSTEM SHALL display a face selected from the zombie face set based on the normalized domain of the blocked query.
6. THE SYSTEM SHALL select the same face for the same normalized domain every time, across sessions and restarts.
7. THE SYSTEM SHALL always select a face that exists in the zombie face set.
8. IF a face image fails to load, THEN THE SYSTEM SHALL fall back to a default face without interrupting the launch.

### R5. Defense
**User story:** As a user, I want to see my network defended in real time, and shoot some zombies down myself for fun.

1. WHEN the user clicks or taps a target (or presses the launch control), THE SYSTEM SHALL fire a missile at it.
2. WHEN a missile reaches a zombie, THE SYSTEM SHALL detonate that zombie early. User fire SHALL NOT change any block statistics and SHALL NOT be required.
3. THE SYSTEM SHALL destroy every zombie before it reaches the house. WHEN a zombie reaches the perimeter, THE SYSTEM SHALL detonate it.
4. THE SYSTEM SHALL, by default, detonate each zombie at a random point along its flight path within the perimeter band, to show blocking in real time.
5. THE SYSTEM SHALL keep a game score equal to the number of zombies the user shot before they auto-detonated. The game score SHALL NOT change any Pi-hole statistic.
6. THE SYSTEM SHALL show a crosshair that follows the pointer over the map, in place of the default cursor. WHEN the crosshair is over a zombie's hitbox, THE SYSTEM SHALL show a lock-on state. THE SYSTEM SHALL show the normal cursor over the HUD and the drawer.
7. WHERE the user plays by keyboard, THE SYSTEM SHALL move the same crosshair with the arrow keys and fire with a key (R8.2). Lock-on SHALL NOT rely on color alone or on animation under reduced motion.

### R6. DEFCON and stats
1. THE SYSTEM SHALL compute a DEFCON level from the block rate over a rolling window.
2. THE SYSTEM SHALL show Pi-hole totals (queries, blocked, allowed) and, separately, the game score (zombies shot).
3. A higher block rate SHALL never produce a calmer DEFCON level.
4. THE SYSTEM SHALL show a compact, small-text HUD in a screen corner at all times, with DEFCON and the Pi-hole totals.

### R7. Insight panel
**User story:** As a user, I want to know what the zombies mean.

1. THE SYSTEM SHALL show top blocked domains, top tracker companies, and top client devices.
2. THE SYSTEM SHALL show a plain-language summary (e.g. "Your TV sent the most zombies today").
3. WHEN the user selects a list item in the drawer, THE SYSTEM SHALL show its domain, company, origin, and client.
4. THE SYSTEM SHALL show the insight panel as a side drawer that overlays the map, opened and closed by a dedicated button or a key. Clicking or tapping a zombie SHALL NOT open the drawer; it fires a missile (R5.1).

### R8. Accessibility and controls
1. THE SYSTEM SHALL be fully playable with a single pointer/click input.
2. THE SYSTEM SHALL support keyboard-only operation.
3. THE SYSTEM SHALL provide high-contrast colors and a reduced-motion option in which explosions are a simple fade.
4. WHERE sound exists (optional), THE SYSTEM SHALL provide a mute control and a volume control, with the mute control as a button on the screen, and SHALL default to unmuted.
5. THE SYSTEM SHALL let the drawer be opened and closed by keyboard (toggle key, Esc), and SHALL show it without animation under reduced motion.
6. THE SYSTEM SHALL generate all sound in the browser with the Web Audio API, from synthesized noise and oscillators only (R9.2).
7. THE SYSTEM SHALL NOT load audio files or third-party samples, SHALL make no network request for sound, and SHALL NOT pass any queried domain name to the audio code (R1.5).
8. THE SYSTEM SHALL create the audio context only after the user's first click, tap, or key press, and SHALL stay silent until then. WHEN that first action occurs, THE SYSTEM SHALL start sound unless the user has muted it.
9. THE SYSTEM SHALL provide a Launch sound: a 0.4 s noise whoosh in three bands (low roar, mid whoosh, reversed hiss), an 8 Hz shake for the first 0.2 s, and an echo that swells to a peak and then fades, about 2.8 s in all.10. THE SYSTEM SHALL provide an Explosion sound of about 2.5 s: a wide blast, a thunder roll, debris pops, and three deep cycling tones, with no drum-like thump. WHEN the crosshair hits a target (R5.2), THE SYSTEM SHALL play it.
11. THE SYSTEM SHALL provide an Intercept sound: the Launch, then the Explosion with a glass-break and a sizzle at impact. WHEN the user fires (R5.1, primary mouse button pressed), THE SYSTEM SHALL play it.
12. THE SYSTEM SHALL provide an Intercept + Explosion sound: the Intercept plus a second Explosion 0.5 s later. This sound and the standalone Launch (R8.9) SHALL be created but not wired to any game event.
13. THE SYSTEM SHALL provide a looped ambient hum on A (55 Hz) with its octave and fifth, tuned exactly with no detuning, that swells over a 20 s cycle and changes tone over a 30 s cycle. The hum SHALL start with the first action (R8.8) and SHALL have its own on/off toggle.
14. THE SYSTEM SHALL NOT change or silence sound because reduced motion is on; reduced motion applies to visuals only. Sound stops only when the user mutes it.
15. THE SYSTEM SHALL play sound only for the user's own actions: the Intercept WHEN the user fires (R8.11) and the Explosion WHEN the crosshair hits a target, that is, a user missile reaches a zombie (R5.2; R8.10). THE SYSTEM SHALL NOT play any sound when a query arrives, when a zombie launches from its origin, or when an allowed arc is drawn (R4.2, R4.3), and SHALL NOT play sound for auto-detonation (R5.3, R5.4) unless the auto-detonation sound option is on (R8.16).
16. THE SYSTEM SHALL provide an option to play sound when a zombie auto-detonates (R5.3, R5.4), playing the same Explosion a hit by clicking plays (R8.10, R8.15). The option SHALL default to on.
17. THE SYSTEM SHALL NOT play more than 5 sound effects at once.

### R9. Theme
1. THE SYSTEM SHALL use a green-phosphor command-center look with fun-spooky zombie art (original, not copied from any game or brand), with pale white reserved for allowed traffic.
2. THE SYSTEM SHALL NOT use third-party trademarks, characters, or copyrighted audio. All audio SHALL be synthesized in the browser, with no audio files or samples (R8.6, R8.7).
3. THE SYSTEM SHALL draw high-contrast scanlines over the map layer only, below the crosshair, HUD and drawer. The overlay SHALL NOT intercept pointer input.
4. WHEN the hum (R8.13) starts, THE SYSTEM SHALL start one slow rolling bar over the scanlines, with a sweep time equal to the hum cycle. Before the hum starts, only the static scanlines show. THE SYSTEM SHALL pause the bar while the hum is toggled off.
5. WHEN a user missile reaches a zombie (R5.2) or a zombie auto-detonates (R5.3, R5.4), THE SYSTEM SHALL briefly surge the scanlines (darker lines, brighter bar, about 100 ms) with a one-to-two-frame brightness blip, at most once per minimum gap. The flicker SHALL play whether or not sound is muted and whether or not the auto-detonation sound option (R8.16) is on, and SHALL be lighter for auto-detonation.
6. WHERE reduced motion is on, THE SYSTEM SHALL show static scanlines only, with no rolling bar, surge or blip.

### R10. Packaging
1. THE REPO SHALL include an open-source license, install instructions, and a `.kiro` directory.
2. THE SYSTEM SHALL be deployable as a public demo and runnable locally against a real Pi-hole.

### R11. Traffic Simulator add-on (optional, stretch)
**User story:** As a Pi-hole owner with a quiet network, I want repeatable browsing traffic so ZWACS has both blocked and allowed queries to show.

1. WHERE the add-on is installed, THE SYSTEM SHALL treat it as a separate Docker Compose service that generates traffic only.
2. THE SYSTEM SHALL work fully, with no errors or missing features, when the add-on is absent.
3. THE ADD-ON SHALL resolve DNS through the Pi-hole by an explicit `dns:` setting.
4. THE ADD-ON SHALL visit configured seed sites, wait for page load, follow random links to a configurable depth, and pause a random delay between visits.
5. THE ADD-ON SHALL be configurable for seed sites (ad-heavy and clean), crawl depth, delay range, and run duration or continuous mode.
6. THE ADD-ON SHALL NOT modify Pi-hole blocklists or send data to ZWACS. ZWACS keeps reading the Pi-hole query log.
7. THE SYSTEM SHALL be able to filter to simulator queries via the existing QueryEvent `client` field. **DECISION:** identification method (see design.md).
8. THE SYSTEM SHALL keep simulator traffic out of the sanitized demo dataset (R2).
9. WHERE stretch deployment is built, THE ADD-ON SHALL ship as one Docker image that runs on Mac and on 64-bit Raspberry Pi OS (arm64, Pi 4B 4GB).
10. THE ADD-ON SHALL take all behavior (seed sites, crawl depth, delay range, run duration, Pi-hole DNS address) from a mounted config file or environment variables, never baked into the image.
11. THE ADD-ON SHALL use one browser with 1-2 concurrent pages.
12. THE ADD-ON SHALL support multiple instances, one per machine, each with its own seed profile and its own client address in the Pi-hole log.

## Optional (stretch): hardware
- H1. WHERE an AtomS3 acts as a mouse, tilt SHALL pan the map and a touch button SHALL launch a missile.
- H2. WHERE the AtomS3 screen is used, it SHALL show DEFCON and zombie count.
- H3. WHERE an Atom Lite is used, it SHALL report anonymized BLE sightings and show an LED status.
- H4. The app SHALL work fully without any hardware.
- H5. Voice launch ("fire missile") is deferred until a use case exists.

## Out of scope
File scanning/DSPM features, multi-user accounts, remediation actions on the Pi-hole.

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
- **Threat Level**: a 1-5 status level derived from the recent block rate. 5 is the calmest, 1 the most alarmed.
- **Replay**: recorded events played back on the board, from a capture file, the bundled sanitized dataset or the synthetic fallback. No Pi-hole needed.

## Requirements

### R1. Pi-hole data ingest
**User story:** As a Pi-hole owner, I want the app to read my live queries so the board reflects my network.

1. WHEN the user supplies a Pi-hole v6 URL and app password, THE SYSTEM SHALL authenticate and poll recent queries.
2. WHEN a query is returned, THE SYSTEM SHALL classify it as blocked or allowed using Pi-hole's status field.
3. IF Pi-hole is unreachable or authentication fails, THEN THE SYSTEM SHALL show a clear status message and keep running without crashing.
4. WHEN connection is restored, THE SYSTEM SHALL resume without a restart.
5. THE SYSTEM SHALL NOT send queried domain names to any external service. **DECISION:** confirm local-only lookup (see R3).

### R2. Replay
**User story:** As a judge or visitor without Pi-hole, I want to try the app anyway.

1. THE SYSTEM SHALL pick its source once at startup. WHERE `REPLAY_FILE` is set, THE SYSTEM SHALL replay that file (R2.5). Otherwise, WHERE `PIHOLE_URL` is set, THE SYSTEM SHALL stream live queries from Pi-hole (R1). Otherwise, THE SYSTEM SHALL replay the bundled sanitized dataset `data/demo-dataset.json`. The synthetic generator SHALL be used only if the bundled dataset is missing or cannot be read.
2. WHEN the source is a replay (a capture file, the bundled dataset or the synthetic generator), THE SYSTEM SHALL label the board visibly "REPLAY". In live mode THE SYSTEM SHALL show no source label.
3. THE SYSTEM SHALL be fully usable and testable with no Pi-hole configured, through a public URL.
4. WHERE recorded data is replayed, THE SYSTEM SHALL support a speed multiplier that changes only when zombies appear. Totals and rates SHALL be computed from the original event timestamps and SHALL NOT change with speed.
5. WHERE a capture file is supplied, THE SYSTEM SHALL replay it in the same event shape as live, in timestamp order and with original timestamps, labelled as a replay (R2.2).
6. THE SYSTEM SHALL NOT bundle or commit raw capture files; they stay local and gitignored. The public demo SHALL use only the sanitized dataset.
7. WHEN the source is a replay of a file, whether the bundled dataset or a capture file, THE SYSTEM SHALL send the speed with each event, alongside the existing mode, and SHALL omit it for live and for the synthetic generator. WHERE the speed is above 1, THE SYSTEM SHALL show it next to the label (for example "REPLAY 20x").
8. WHERE the events carry a replay speed (R2.7), THE SYSTEM SHALL run the status window (R6.1) on replay time: each event SHALL be recorded at its own original timestamp, and "now" for the window SHALL be the timestamp of the latest event received, not the wall clock. In live mode and in the synthetic generator, the status window SHALL keep using the wall clock, unchanged. Speed, the idle-gap cap and looping SHALL NOT change the block rate or Threat Level after any given event (R2.4, R2.9, R2.12, R6.1).
9. WHERE `REPLAY_MAX_GAP_MS` is set, THE SYSTEM SHALL shorten any gap between two consecutive events that is longer than that value to that value, before the speed is applied. Event timestamps SHALL NOT change. Unset means no cap.
10. WHERE `REPLAY_START_MS` is set, THE SYSTEM SHALL begin replay that many milliseconds into the capture and SHALL skip earlier events. Totals count from that point. Every pass after the first also begins at that point. Unset means 0.
11. THE SYSTEM SHALL read the speed from the environment variable `REPLAY_SPEED`, default 1, accepted range 0.1 to 200. WHEN the value is not a number in range, THE SYSTEM SHALL log one error line and use 1.
12. WHEN replay reaches the last event, THE SYSTEM SHALL start again from the first event and keep going until stopped. Each pass SHALL shift event timestamps forward by the replayed length (from the start point to the last event) plus one average gap, so time never goes backward and rolling windows stay valid, and SHALL give its events unique ids.
13. THE SYSTEM SHALL build the sanitized dataset so that it keeps the capture's real timing and block rate: every event is kept except local-name and IP-address lookups, each with its offset and its real status (blocked or allowed). A blocked event SHALL keep its real domain only when that domain is on the origin allow-list. Every other kept event SHALL carry a numbered placeholder domain under `.invalid` from a small fixed set (for example `allowed-17.invalid` or `blocked-4.invalid`). The same real domain always maps to the same placeholder. No real allowed domain, no unlisted blocked domain and no client or device name SHALL appear in the dataset (R2.6).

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
3. WHEN an allowed query arrives, THE SYSTEM SHALL draw a thin, dim, pale-white arc from the house. WHERE Halloween mode is on (R9.7), THE SYSTEM SHALL instead draw a small pumpkin bucket travelling outward from the house, with the same sampling and cap (R4.4). Pumpkin buckets only; no depictions of children. The bucket SHALL differ from a zombie in shape and brightness, not color alone.
4. THE SYSTEM SHALL cap on-screen objects and draw a representative sample during bursts, with no summary marker. Pi-hole totals SHALL stay exact.
5. WHEN a zombie launches, THE SYSTEM SHALL display a face from the zombie face set chosen by launch order: the nth zombie drawn on the board (counting from 0) gets face n mod the face count, in manifest order. Blocked events not drawn because of the cap and sampling (R4.4) do not advance the count.
6. THE SYSTEM SHALL assign every face in the set once, in manifest order, before any face repeats. The face SHALL NOT depend on the domain, and the count starts again at 0 when the board starts. A face that fails to load is still assigned; only its drawing falls back (R4.8).
7. THE SYSTEM SHALL always select a face that exists in the zombie face set.
8. IF a face image fails to load, THEN THE SYSTEM SHALL fall back to a default face without interrupting the launch.

### R5. Defense
**User story:** As a user, I want to see my network defended in real time, and shoot some zombies down myself for fun.

1. WHEN the user clicks or taps a target (or presses the launch control), THE SYSTEM SHALL fire a missile at it.
2. WHEN a missile reaches a zombie, THE SYSTEM SHALL detonate that zombie early. User fire SHALL NOT change any block statistics and SHALL NOT be required.
3. THE SYSTEM SHALL destroy every zombie before it reaches the house. WHEN a zombie reaches the perimeter, THE SYSTEM SHALL detonate it.
4. THE SYSTEM SHALL, by default, detonate each zombie at a random point along its flight path within the perimeter band, to show blocking in real time.
5. THE SYSTEM SHALL keep a game score equal to the number of zombies the user shot before they auto-detonated. The game score SHALL NOT change any Pi-hole statistic.
6. THE SYSTEM SHALL show a crosshair that follows the pointer over the map, in place of the default cursor. WHEN the crosshair is over a zombie's hitbox, THE SYSTEM SHALL show a lock-on state. THE SYSTEM SHALL show the normal cursor over the HUD, the drawer, the title and its (i) button, and the instructions popover (R8.26).
7. WHERE the user plays by keyboard, THE SYSTEM SHALL move the same crosshair with the arrow keys and fire with a key (R8.2). Lock-on SHALL NOT rely on color alone or on animation under reduced motion.
8. WHERE Halloween mode is on (R9.7), THE SYSTEM SHALL draw every missile, whether fired by the user or launched by auto-defense (R5.1, R5.4), as candy corn (three bands: white tip, orange middle, yellow base), rotated to its direction of flight. Hit detection, the hitbox, detonation points, the game score and the Explosion SHALL NOT change (R5.2, R5.3, R5.5).

### R6. Threat Level and stats
1. THE SYSTEM SHALL compute a Threat Level from the block rate over a rolling window.
2. THE SYSTEM SHALL show Pi-hole totals (queries, blocked, allowed) and, separately, the game score (zombies shot).
3. A higher block rate SHALL never produce a calmer Threat Level.
4. THE SYSTEM SHALL show a compact, small-text HUD in a screen corner at all times, with the Threat Level and the Pi-hole totals.
5. THE SYSTEM SHALL show the Threat Level in the HUD with a text label ("Threat Level 5: CALM", "Threat Level 4: GUARDED", "Threat Level 3: ALERT", "Threat Level 2: ELEVATED", "Threat Level 1: CRITICAL"). Levels 2 and 1 SHALL also have a border or shape cue, not color alone (R8.3).
6. WHERE the level is 2 or 1 and has been shown for at least `ALERT_HOLD_MS` (2000), THE SYSTEM SHALL pulse the HUD: 1 pulse per second at level 2 and 1.5 per second at level 1, never above 2 per second. Pulses SHALL be counted together with the Whacked! panel's flashes so the total stays within 3 flashes per second (R12.4), and SHALL NOT hide the focus outline. The pulse SHALL stop after the level has been above 2 for `ALERT_HOLD_MS`. The hold and the pulse run on the wall clock, not replay time.
7. WHERE reduced motion is on, THE SYSTEM SHALL not pulse and SHALL use the static border cue (R8.3). THE SYSTEM SHALL announce a change of level once, politely, through a status region, and not on each pulse. THE SYSTEM SHALL NOT play any sound for a level change (R8.15). The hold SHALL affect only how the level is shown, never how it is computed (R6.1, R6.3).

### R7. Insight panel
**User story:** As a user, I want to know what the zombies mean.

1. THE SYSTEM SHALL show top blocked domains, top tracker companies, and top client devices.
2. THE SYSTEM SHALL show a plain-language summary (e.g. "Your TV sent the most zombies today").
3. WHEN the user selects a list item in the drawer, THE SYSTEM SHALL show its domain, company, origin, and client.
4. THE SYSTEM SHALL show the insight panel as a side drawer that overlays the map, opened and closed by a dedicated button or a key. Clicking or tapping a zombie SHALL NOT open the drawer; it fires a missile (R5.1).
5. THE SYSTEM SHALL leave `.invalid` placeholder domains (R2.13) out of the insight lists; they still count in the totals.

### R8. Accessibility and controls
1. THE SYSTEM SHALL be fully playable with a single pointer/click input.
2. THE SYSTEM SHALL support keyboard-only operation.
3. THE SYSTEM SHALL provide high-contrast colors and a reduced-motion option in which explosions are a simple fade.
4. WHERE sound exists (optional), THE SYSTEM SHALL provide a mute control and a volume control, with the mute control as a button on the screen next to the settings button (R8.18), and SHALL default to unmuted.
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
18. THE SYSTEM SHALL show a settings button (gear icon) in the top-right corner. WHEN the user activates it by pointer or by the `s` key, THE SYSTEM SHALL open a centered dialog holding these options, with their current labels and behavior unchanged: auto-defense, high contrast, reduced motion, volume, ambient hum, auto-detonation sound, and Halloween mode (R9.7). THE SYSTEM SHALL remove those controls from the main screen, except the mute button (R8.4).
19. THE SYSTEM SHALL make the dialog operable by keyboard: focus moves into it and stays inside it while open, Esc closes it, and focus returns to the settings button on close. It SHALL be labelled as a dialog for assistive technology (R8.2, R8.5).
20. THE SYSTEM SHALL NOT fire a missile or move the crosshair for key presses made while the dialog has focus. Space and Enter operate the dialog's controls only (R5.1, R5.7).
21. THE SYSTEM SHALL have at most one of the settings dialog, the insight drawer and the instructions popover (R8.26) open at a time: opening one closes the others. The normal cursor SHALL show over the dialog and the popover (R5.6). While the dialog has focus, the `s` key SHALL close it and the `h` and `i` keys SHALL do nothing. While the popover is open, `i` and `s` SHALL open their panel and close the popover, and `h` SHALL toggle Halloween mode as usual.
22. THE SYSTEM SHALL keep the board running while the dialog is open.
23. WHERE reduced motion is on, THE SYSTEM SHALL show the dialog without animation (R8.5).
24. THE SYSTEM SHALL treat a click or key press on the settings button as the first user action for starting audio (R8.8).
25. THE SYSTEM SHALL remember in browser storage only the settings the user has changed, never a domain or any traffic data, so a setting the user never touched keeps following its default or the browser's own preference (reduced motion and contrast, R8.3). The `halloween` URL parameter (R9.7) SHALL override a stored Halloween value. WHEN nothing is stored, THE SYSTEM SHALL use the specified defaults (unmuted, Halloween mode on). WHEN storage is unavailable, THE SYSTEM SHALL keep working with the defaults.
26. THE SYSTEM SHALL show the title `ZWACS · Threat Level Dashboard` on the board at all times, followed by an (i) button with an accessible name and reachable with Tab. WHEN the user activates the (i) button by pointer, Enter or Space, THE SYSTEM SHALL open a small instructions popover with this text: "Zombies are DNS queries your Pi-hole blocked. Click one to fire at it. Arrows move the crosshair, Space or Enter fires. `i` insights, `s` settings, `h` Halloween."
27. WHEN the user presses Esc or activates the (i) button again, THE SYSTEM SHALL close the popover and return focus to the (i) button. WHEN the user clicks outside the popover, THE SYSTEM SHALL close it without moving focus. A click on the map that closes the popover SHALL also fire as usual (R5.1).
28. While the popover has focus, arrows, Space and Enter SHALL NOT move the crosshair or fire (R5.7, R8.20).
29. THE SYSTEM SHALL place the title and its (i) button at the top center of the board, with the source label and replay clock directly below the title, and the instructions popover at the bottom center. All of them SHALL sit below the drawer in stacking order and clear of the HUD (top left), the mute and settings buttons (top right) and the Whacked! panel (left side, R12.6) and legend (lower left). At any width, the title SHALL NOT overlap the HUD or the top-right buttons, and at any width where the Whacked! panel or legend is shown, the popover SHALL NOT overlap them.
30. WHERE reduced motion is on, THE SYSTEM SHALL show and hide the popover without animation (R8.3). The popover SHALL NOT blink. The title and popover SHALL NOT read or show any domain or traffic data, and SHALL NOT change any statistic, score or Threat Level.
31. WHEN the page loads, THE SYSTEM SHALL start attract mode: it SHALL show the instructions popover for `ATTRACT_SHOW_MS` (10000), then hide it for `ATTRACT_HIDE_MS` (20000) while the board keeps running as usual, and repeat. Attract mode SHALL run in every source mode, live and replay (R2.1).
32. WHEN the user clicks, taps or presses a key, THE SYSTEM SHALL end attract mode. The popover SHALL close, unless that input was on the popover or the (i) button. Pointer movement alone SHALL NOT count as input. WHEN no click, tap or key press has happened for `ATTRACT_IDLE_MS` (60000), THE SYSTEM SHALL start attract mode again (R8.31).
33. Attract mode SHALL NOT move focus, SHALL NOT count as a user action for starting audio (R8.8), and SHALL NOT be announced as a live region. While the drawer or the settings dialog is open, attract mode SHALL NOT open the popover. Attract timing SHALL use the wall clock, not replay time.

### R9. Theme
1. THE SYSTEM SHALL use a green-phosphor command-center look with fun-spooky zombie art (original, not copied from any game or brand), with pale white reserved for allowed traffic.
2. THE SYSTEM SHALL NOT use third-party trademarks, characters, or copyrighted audio. All audio SHALL be synthesized in the browser, with no audio files or samples (R8.6, R8.7).
3. THE SYSTEM SHALL draw high-contrast scanlines over the map layer only, below the crosshair, HUD and drawer. The overlay SHALL NOT intercept pointer input.
4. WHEN the hum (R8.13) starts, THE SYSTEM SHALL start one slow rolling bar over the scanlines, with a sweep time equal to the hum cycle. Before the hum starts, only the static scanlines show. THE SYSTEM SHALL pause the bar while the hum is toggled off.
5. WHEN a user missile reaches a zombie (R5.2) or a zombie auto-detonates (R5.3, R5.4), THE SYSTEM SHALL briefly surge the scanlines (darker lines, brighter bar, about 100 ms) with a one-to-two-frame brightness blip, at most once per minimum gap. The flicker SHALL play whether or not sound is muted and whether or not the auto-detonation sound option (R8.16) is on, and SHALL be lighter for auto-detonation.
6. WHERE reduced motion is on, THE SYSTEM SHALL show static scanlines only, with no rolling bar, surge or blip.
7. THE SYSTEM SHALL provide a Halloween mode that applies R4.3, R5.8 and R12. It SHALL be on by default and SHALL be switchable by the `h` key, a URL parameter (`halloween=0` or `halloween=1`) and the settings dialog (R8.18). With it off, the board uses the original look.
8. Halloween art and names SHALL be original or generic shapes. No third-party film, game or brand names, characters or logos in the UI, README or video (R9.2).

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

### R12. The Whacked! panel
**User story:** As a viewer, I want to see every zombie face that has been destroyed and how many times, with a running count of confirmed hits.

1. WHERE Halloween mode is on (R9.7), THE SYSTEM SHALL show a translucent panel, the Whacked! panel, on the left side of the map, with the visible title "Whacked!" above a matrix of the zombie face set: one cell per face in the manifest, in manifest order, and no other cells. Each cell SHALL show that face's image and its hit count. The panel SHALL show no other text except the title, the cell counts and the Confirmed hits count (R12.7). The panel SHALL receive face indexes only, never the domain name.
2. WHEN a zombie that carries a face (R4.5) is destroyed, THE SYSTEM SHALL add 1 to the hit count of that face's cell (face index mod the face count). The count SHALL change after the explosion finishes (about EXPLOSION_DURATION_MS). Cell counts SHALL keep counting while Halloween mode is off. A destroyed zombie with no face SHALL add to Confirmed hits only. Panel timing uses the wall clock, not replay time.
3. Each cell's hit count SHALL start at 0 when the board starts and SHALL roll over after 999: the count after 999 is 0. THE SYSTEM SHALL always show each cell's count as exactly 3 digits, zero-padded, from `000` to `999`; after `999` it SHALL show `000`. The matrix SHALL be fixed width, so a count never takes more than 3 digits. No destruction SHALL be dropped from the cell counts. Rollover SHALL NOT change any other counter.
4. WHEN a cell's count changes, THE SYSTEM SHALL give that cell a brief brightness flash that never reaches full white, only when the shared flash budget allows it; otherwise the count changes with no flash. THE SYSTEM SHALL keep total flashing on the screen, including the HUD pulse (R6.6), within 3 flashes in any second.
5. WHERE reduced motion is on, THE SYSTEM SHALL NOT flash cells; only the number changes (R8.3).
6. THE SYSTEM SHALL size each cell face at about 40px and SHALL scale the panel's text (title, cell counts and Confirmed hits) down with it, to 9px, never below 9px so it stays readable. THE SYSTEM SHALL place the panel at the left edge of the map, vertically centered between the HUD and the legend, SHALL hide it on small screens and whenever that space is too short for it, SHALL NOT intercept pointer input over it, and SHALL keep it clear of the HUD (top left), the settings and mute buttons (top right), the drawer, the title and instructions popover (R8.29) and the legend.
7. THE SYSTEM SHALL show a "Confirmed hits" count on the panel: the number of zombies drawn and then destroyed on the board, by user shot, by auto-defense missile or by perimeter detonation (R5.2, R5.3, R5.4). It SHALL be separate from the Pi-hole totals and the game score and SHALL NOT change either (R6.2). Because of the cap and sampling (R4.4), it MAY be lower than the Pi-hole blocked total, and SHALL be labelled "Confirmed hits". It SHALL NOT roll over, so after any cell rolls over it no longer equals the sum of the cells. The title, the count and every cell count SHALL be readable text, not a live region.
8. THE SYSTEM SHALL keep the panel and the count from changing any Pi-hole statistic, the game score or the Threat Level.
9. THE SYSTEM SHALL show every cell at full opacity while the panel is shown, apart from a cell's brief flash (R12.4). There is no queue, no crossfade and no fade out between faces.

## Optional (stretch): hardware
- H1. WHERE an AtomS3 acts as a mouse, tilt SHALL pan the map and a touch button SHALL launch a missile.
- H2. WHERE the AtomS3 screen is used, it SHALL show the Threat Level and zombie count.
- H3. WHERE an Atom Lite is used, it SHALL report anonymized BLE sightings and show an LED status.
- H4. The app SHALL work fully without any hardware.
- H5. Voice launch ("fire missile") is deferred until a use case exists.

## Out of scope
File scanning/DSPM features, multi-user accounts, remediation actions on the Pi-hole.

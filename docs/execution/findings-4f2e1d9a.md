<!--
Copyright (c) 2025 Richard Devera. All rights reserved.
This file is part of kiroween-2026, a proprietary software product.
Unauthorized copying, distribution, or modification is strictly prohibited.
-->

# Findings — Research packet 4f2e1d9a

```yaml
kit: gated-workflow
version: 0.1.74
uuid: 4f2e1d9a-7c83-4b56-ae91-0d5f68c3e720
persona: Research
```

---

## DECISION 1 — Stack

**Options evaluated:** TypeScript (Vite + canvas/SVG) with a thin Node backend vs. Python backend + TypeScript web frontend.

**Findings:**

- **Single-language consistency.** A full-TypeScript stack (Node + Vite browser) means one toolchain, one dependency manifest, one test runner, and no serialization boundary between backend types and frontend types. A Python backend introduces a second language, a second virtual-environment setup, and a JSON contract that must be manually kept in sync with TypeScript interfaces.
- **Pi-hole v6 API client availability.** A native TypeScript/JavaScript client for the Pi-hole v6 API exists and is actively maintained (posted to the official Pi-hole Discourse, May 2025). It covers auth, session management, stats, DNS control, and query log. No equivalent published TypeScript/JS SDK existed for v5; the v6 client is a net new asset for this stack. A Python SDK (`pihole6api`) also exists and is in active use, but it offers no advantage here because the TypeScript option is now equivalent.
- **Local-only privacy constraint (R1.5, R3).** Neither stack inherently violates local-only. The constraint is enforced in the origin mapper (no network calls per query), which is implementation-level, not language-level.
- **Hackathon timeline.** A single-language stack reduces context-switching cost. The backend surface is thin: auth, poll, normalize, SSE push. TypeScript Node handles this in a small number of files with no additional runtime.

**Recommendation: TypeScript (Vite + Node backend).**
A published v6 TypeScript client removes the main prior risk of this option, and keeping one language across the stack cuts toolchain overhead that matters on a 20-day timeline.

---

## DECISION 2 — Origin mapping source

**Options evaluated:** Local tracker-ownership dataset (domain → company → country) vs. upstream IP geolocation (resolve the domain, look up the IP's country).

**Findings:**

- **Privacy (R1.5, R3.5).** IP geolocation requires resolving the blocked domain to an IP address, which means sending the domain name to a DNS resolver or a GeoIP lookup service. Even a local MaxMind database requires a DNS lookup first, and Pi-hole blocks many of these domains precisely because they should not be resolved. Routing the blocked domain through any external resolver contradicts R1.5 ("THE SYSTEM SHALL NOT send queried domain names to any external service") and R3.5 (origin must be a valid coordinate — but that's a result constraint, not a method constraint). The local dataset option makes zero network calls per query.
- **Completeness.** A local dataset covers only known trackers. Unknown domains fall back to the "unknown" region (R3.2). IP geolocation in principle covers any domain, but most high-volume Pi-hole hits are well-known ad/tracker networks, so coverage of a good tracker dataset is high for the realistic query mix. DuckDuckgo Tracker Radar (open, JSON, domain → parent entity) and AdGuard/WhoTracks.me `companiesdb` (domain → company + metadata, actively maintained, used in production by AdGuard Home and AdGuard DNS) both provide the domain-to-company mapping. Country can be derived from company headquarters, which is stable and does not require per-query network access.
- **Latency.** An in-memory lookup from a bundled JSON file is sub-millisecond. IP geolocation requires a DNS round-trip plus a database lookup.
- **Offline capability.** The local dataset works with no internet access. IP geolocation requires connectivity.
- **Complexity of building the local dataset.** Neither dataset needs to be built from scratch. DuckDuckgo Tracker Radar and AdGuard companiesdb are publicly available and licensed for reuse. The build step is: download, parse, produce a flat `domain → { company, country, lat, lon }` map, bundle it. A one-time build script, not a live service.

**Recommendation: Local tracker-ownership dataset.**
It is the only option that satisfies R1.5 and R3.5 without architectural exceptions. Practical completeness is high for the realistic Pi-hole query mix, and two maintained public datasets (DuckDuckgo Tracker Radar + AdGuard companiesdb) cover the build without custom data collection.

---

## DECISION 3 — Map rendering

**Options evaluated:** Canvas 2D + simple projection vs. D3 geo.

**Findings:**

- **Performance under burst of events (R4.4).** Canvas draws imperatively to a bitmap; it does not accumulate DOM nodes. Under a burst (many zombies launching simultaneously), Canvas re-renders the scene each frame without touching the DOM. D3 targeting SVG creates one DOM element per object; at high counts (dozens of simultaneous arcs and zombies), SVG reflows become the bottleneck. D3 can target Canvas instead of SVG, which recovers performance, but at that point D3's main benefit (data-to-DOM binding) is gone and you are writing the same imperative draw code as plain Canvas anyway.
- **Implementation complexity.** A simple equirectangular or Mercator projection is about 20 lines of math. It is enough for a full-screen world map with lat/lon-to-pixel conversion. D3-geo adds a large dependency (~150 KB), a projection pipeline, and path generators. For this application — arcs, zombie markers, and a house pin — the custom projection is easier to reason about and easier to tune for the phosphor-screen aesthetic.
- **Visual polish for the WarGames big-board look (R9).** The phosphor look is achieved through color palette, glow effects (Canvas `shadowBlur`), and scanline overlays — none of which require D3. D3 excels at choropleth maps and geographic detail; neither is needed here. The world map base can be a pre-rendered SVG or a simplified TopoJSON rendered once to Canvas on load, eliminating D3 for the static layer entirely.

**Recommendation: Canvas + simple projection.**
It handles burst performance without DOM pressure, requires no large dependency, and gives full control over the phosphor visual style. The world basemap can be rendered once from a lightweight TopoJSON file without pulling in the full D3-geo pipeline.

---

## DECISION 4 — Defense mode

**Options evaluated:** Manual only, auto only, or both with toggle.

**Findings:**

- **Fun factor (R5).** Manual firing is the interactive core of the game. Clicking to intercept a zombie is the action that makes the board a game rather than a dashboard. Auto-only removes user agency entirely, turning the display into a passive screensaver. Manual-only preserves the game loop.
- **Wall-display use case (R5.4, R5.4).** R5.4 states "WHERE auto-defense is enabled, THE SYSTEM SHALL intercept zombies automatically." The requirement already anticipates both modes. A wall display running unattended benefits from auto-defense so the board does not fill with breached zombies overnight. Auto is optional and secondary; the requirement uses "where" (conditional), not "shall" (mandatory).
- **Implementation complexity.** The game loop already needs hit detection to support manual firing. Auto-defense is a scheduler that calls the same fire-and-detect function on a timer without waiting for a click. The delta in implementation between manual-only and both-with-toggle is small: one boolean in settings, one interval in the game loop. Building both does not materially increase scope on a 20-day timeline.
- **Design coherence.** A toggle in the Settings component (R10 / Component 10 in design.md) is already planned. Auto-defense belongs there alongside Pi-hole URL, motion, and sound. Its presence is consistent with the existing settings surface.

**Recommendation: Both, with auto-defense as a toggle (default off).**
Manual firing is the primary experience and default. Auto-defense enables the wall-display use case at low additional cost. The requirement already describes this model (R5.4), so "both" is not scope expansion — it is the full implementation of what the contract already names.

---

```
blocked: none
outcome: continue
desired outcome: Lead launches the next persona. This session is finished. You stay in the Lead session.
```

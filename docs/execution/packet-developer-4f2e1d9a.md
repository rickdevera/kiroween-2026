<!--
Copyright (c) 2025 Richard Devera. All rights reserved.
This file is part of kiroween-2026, a proprietary software product.
Unauthorized copying, distribution, or modification is strictly prohibited.
-->

# Execution packet — Developer

```yaml
kit: gated-workflow
version: 0.1.74
uuid: 4f2e1d9a-7c83-4b56-ae91-0d5f68c3e720
title: NORAD Zombie Defense — Phase 0 + Phase 1 scaffold
repo: kiroween-2026
this_packet: docs/execution/packet-developer-4f2e1d9a.md
persona: Developer
next: Git
depends_on: Research
contract:
  - requirements.md
  - design.md
  - tasks.md
```

## Prerequisite

Read `docs/execution/findings-4f2e1d9a.md`. Apply the recommended stack, mapping source, map renderer, and defense mode from that file. Do not invent a choice the findings file does not name.

## Scope

Implement **Phase 0** and **Phase 1** from `tasks.md` only. Do not begin Phase 2 or later.

### Phase 0 — Setup

- Initialize the repo scaffold using the stack named in findings: package manager, TypeScript config, linter, formatter.
- Write three `.kiro/steering` docs:
  - `product.md` — fun-spooky tone, no trademarks, kid-safe, demo-mode label requirement (R2.2, R9).
  - `tech.md` — stack choice, privacy rules (queried domains stay local, password never sent to browser — R1.5, design.md Privacy), no external lookups in the mapper.
  - `structure.md` — folder layout, file naming conventions for this stack.
- Write an open-source `LICENSE` file (MIT).
- Write a `README.md` stub: project name, one-line description, placeholder sections for install, run, and license. Technical Writer fills the detail; leave the structure.
- Do not modify `.gitignore` to remove `.kiro` from tracking if it is currently tracked.

### Phase 1 — Data in

Implement these components from `design.md`:

1. **Pi-hole client** (R1):
   - Authenticates against Pi-hole v6 API using URL + app password supplied via environment variable.
   - Polls recent queries since a timestamp, returns them as `QueryEvent` objects (`id`, `time`, `domain`, `client`, `status: blocked | allowed`).
   - Handles unreachable host and bad credentials with a clear error state; retries with exponential backoff on transient failures (R1.3, R1.4).
   - Never sends queried domain names to any external service (R1.5).
   - Unit tests with a mock Pi-hole API: auth success, auth failure, poll success, transient error + retry, permanent failure.

2. **Demo source** (R2):
   - Generates synthetic `QueryEvent` objects with realistic domains, clients, and a mix of blocked/allowed statuses.
   - Replays them on a configurable interval so the event shape is identical to the live source.
   - Labels itself as demo mode (R2.2) — sets a flag the UI layer can read; does not render UI.
   - Unit tests: events have required fields; blocked/allowed ratio is within a sane range; replay fires events at the expected interval.

3. **Query normalizer** skeleton (R3.4):
   - Lowercases, strips trailing dots, resolves to registrable domain.
   - Property-based tests: idempotent (normalize twice = once); case-insensitive; trailing dot ignored.
   - This is the normalizer only. Origin mapper is Phase 2 — do not build it here.

## Files

Write all source under `src/`. Write all tests alongside the source or in a `tests/` directory consistent with the stack. Write copyright headers on every new source file per the project copyright rule.

## Regression

Before the stop block, run the full test suite and record `ran` and `result` in the response file.

List all created or modified file paths in the response file under `package.comments.files` — Git reads that list.

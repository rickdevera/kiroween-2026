<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->

# Contributing to ZWACS

ZWACS is MIT licensed (see [LICENSE](LICENSE)). This page covers setup, the checks to run before a pull request, the license header, and the Kiro workflow.

## Set up a clean clone

You need Node.js 20 or later and npm 10 or later. A Pi-hole is not needed.

```bash
git clone <repo-url>
cd kiroween-2026
npm install
npm run build:dataset
```

`npm run build:dataset` writes the origin dataset `data/origins.json`, which is not in the repo. Run it once after cloning.

Start the backend and the frontend in two terminals, with no `.env` file:

```bash
# Terminal 1
npm run dev:server

# Terminal 2
npm run dev:client
```

Open the URL the frontend prints (typically `http://localhost:5173`). With no `.env`, `PIHOLE_URL` and `REPLAY_FILE` are unset, so the backend replays the bundled sanitized dataset `data/demo-dataset.json` and the board shows **REPLAY**. To run against a real Pi-hole, see [README.md](README.md).

## Before you open a pull request

Run all three, and make sure each passes:

```bash
npm test
npm run lint
npm run build
```

## License header

Every new `.ts`, `.tsx`, `.js`, `.css`, `.scss`, `.html`, `.md`, `.yaml` and `.yml` file starts with this header, in the comment style of the file type:

```ts
/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
```

Use `<!-- -->` for Markdown and HTML, and `#` for YAML. Do not add a header to `package.json`, `package-lock.json`, `LICENSE`, dot files, generated files or third-party files. The rule is in [`.kiro/steering/license-header.md`](.kiro/steering/license-header.md).

## Capture files stay local

`data/capture/` and any capture file you record are not in the repo, and they are never committed (R2.6). `data/capture/` is in `.gitignore`. A capture holds your own network's domains and client addresses. The public demo uses only the sanitized `data/demo-dataset.json`.

## The Kiro workflow

The project was built with Kiro, and `.kiro/` is part of the repo:

- [`.kiro/specs/zwacs/`](.kiro/specs/zwacs/) holds the spec: `requirements.md`, `design.md`, `tasks.md`, and RFEs in `rfe/`. A change in behavior starts as a spec change.
- [`.kiro/steering/`](.kiro/steering/) holds the rules Kiro follows in this workspace: stack, privacy, layout, product tone and the license header.
- [`.kiro/hooks/`](.kiro/hooks/) holds the commit gate. In a Kiro session, an agent's `git commit` is blocked until the human types `approve git commit` as their own line.
- [`.kiro/agents/`](.kiro/agents/) holds the crew personas (Developer, Git, Technical Writer and others) and the Judge panel.
- `docs/execution/` holds the packets: one Lead packet per uuid, one packet per persona, and each persona's response file. [`docs/execution/packet-index.md`](docs/execution/packet-index.md) lists the uuids.

The full write-up, with an end-to-end example from requirement to test to code, is in [docs/kiro-write-up.md](docs/kiro-write-up.md).

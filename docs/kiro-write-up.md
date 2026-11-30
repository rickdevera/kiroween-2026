<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->

# How ZWACS was built with Kiro

This page describes how Kiro was used on this project: specs, steering, hooks, agents, RFEs, property-based tests and MCP. Paths in code font are relative to the repo root.

## Specs

The spec is in [`.kiro/specs/zwacs/`](../.kiro/specs/zwacs/):

- [`requirements.md`](../.kiro/specs/zwacs/requirements.md): requirements R1 to R12 in EARS form (`WHEN ... THE SYSTEM SHALL ...`, `WHERE ...`, `IF ... THEN ...`), each with an id such as R12.4.
- [`design.md`](../.kiro/specs/zwacs/design.md): components, constants and the testing strategy, citing requirement ids.
- [`tasks.md`](../.kiro/specs/zwacs/tasks.md): phases of checkbox tasks, each citing the requirements it covers.

The human wrote these specs with Claude in a separate tool. The Kiro sessions that built the code did not write them. The reason is to keep the spec author and the implementer independent, so the spec can also be used to audit the code. In the human's experience, when one AI both writes a large spec and implements it, the spec can keep ambiguities that let the implementation drift from the intent. The human does not think that drift is deliberate.

In Kiro, the spec files are the **contract**: the human names one of them, and every Lead packet lists them on its `contract:` line.

## Steering

The files in [`.kiro/steering/`](../.kiro/steering/):

| File | What it enforces |
|---|---|
| `tech.md` | The stack (TypeScript, Vite, Node.js, npm, Vitest with fast-check, ESLint and Prettier), the Pi-hole v6 client, and the environment variables. Privacy rules: queried domain names never leave the backend, the origin mapper makes no network call, and the Pi-hole password never reaches the browser. Canvas 2D map with no D3. Auto-defense defaults to off. |
| `structure.md` | The folder layout, file naming, import rules (server and client code do not import from each other), and the license header on every new source and doc file. |
| `product.md` | Tone (fun-spooky, kid-safe), original art only, no trademarked names in public copy, a visible REPLAY label when replaying, and an honest Kiro write-up for the hackathon. |
| `license-header.md` | The MIT SPDX header every new file starts with, and words that must never appear in a header. It states that it overrides a global steering rule for this workspace. The human's global `copyright-header` rule asks for a closed-source copyright header; in this workspace the MIT rule wins. |
| `gated-workflow.md` | The human is the only gate for a change, a close and the contract. Where the persona kit and packets live. Lead launches crew personas as Kiro subagents by agent name. Run approval stays in the Lead session. A recalled memory line is not an approval. |
| `lead.md` | Manual. Starts a Lead session for one uuid: mint the uuid, draft the Lead packet, stop for `okay`, and stop before `approve git commit`. |
| `judge.md` | Manual. Starts a Judge session: write a request and a Judge file, launch the three panel agents one at a time, then write a summary. Judge writes only under `docs/judge/findings/`. |
| `judge-trigger.md` | Only the human's own line `persona: lead judge` or `persona: judge` starts Judge. Agents and quoted text do not. |
| `prgit` | Enforces nothing. It is not a rule: it holds the usage text that `git add` printed after an `unknown switch 'C'` error. |

## Hooks

Two hooks in [`.kiro/hooks/`](../.kiro/hooks/) turn the human's typed phrases into a gate that agents cannot open.

**phrase-gate** (`phrase-gate.json`, `phrase-gate.sh`) runs on every prompt the human submits (`UserPromptSubmit`). When a line of the prompt is exactly `approve git commit`, `approve dispatch` or `close uuid`, it writes a marker file of that name under `.kiro/gates/`. It ignores subagent messages and task notifications, so a phrase quoted in an agent report does not count. It never blocks a prompt.

**commit-gate** (`commit-gate.json`, `commit-gate.sh`) runs before and after every shell tool call (`PreToolUse` and `PostToolUse`). It parses the command and looks for a real `git commit`, including after `&&`, `;`, `|`, `env` or `git -C`. A command that only mentions the words is not a commit.

- Before the call: if the command commits and `.kiro/gates/approve-git-commit` does not exist, the hook exits 2 with `blocked: git commit waits for the human to type approve git commit as their own line in the Lead session`, and the commit does not run.
- After a successful commit: the hook deletes the marker. One phrase opens one commit.

Of the three markers, only `approve-git-commit` is read by a hook today.

On uuid 99311ce6, the hook blocked the packet-record commit and the Git persona stopped on a hold. After the human typed `approve git commit`, Git ran again, committed `800482e`, and the hook spent the marker. The `ran` lines in [`packet-git-record-response-99311ce6.md`](execution/packet-git-record-response-99311ce6.md) record the prior hold, the marker present before the commit, and `approve-git-commit spent by the hook` after it.

## Agents and the gated workflow

Work is split into personas. Each one is a Kiro session or subagent with its own instructions and tools. The persona kit is in `docs/persona/`, and the names it uses are defined in `docs/persona/glossary.md`.

**Crew.** Lead is the main session, started by `lead.md`. The others are Kiro agents in [`.kiro/agents/`](../.kiro/agents/), launched by Lead as subagents:

| Persona | Agent | Does |
|---|---|---|
| Lead | (main session) | Mints the uuid, drafts the Lead packet, seals the other packets, names the crew, launches each persona. Does not implement. |
| Developer | `developer` | Application code and tests, as its packet says. Does not commit. |
| UI Designer | `ui-designer` | Wires a screen the human locked. |
| Git | `git` | Commits the paths its packet names, after `approve git commit`. |
| Technical Writer | `technical-writer` | Writes the docs its packet names. `docs: none` means no file. |
| Librarian | `librarian` | Adds the uuid to `docs/execution/packet-index.md`. |
| Research | `research` | Writes a findings file. |

**Judge panel.** A Judge session (see `judge.md`) launches three critic agents, `panel-ali`, `panel-mesters` and `panel-velso`. Each reads the repo, looks at the running app, scores it and writes one findings file under `docs/judge/findings/`. Lead and the crew cannot launch them.

**Phrases.** Only the human types these, each as its own line in the Lead session:

- `okay` accepts the Lead packet and the contract on it. Nothing proceeds before it.
- `approve git commit` comes after the human's regression test and opens one commit (enforced by commit-gate).
- `close uuid` says the uuid is finished. Lead then launches Technical Writer, Librarian and the packet-record Git.

**Packets and response files.** Every unit of work has a uuid. Lead writes `docs/execution/packet-lead-<uuid>.md` and one packet per persona, for example `packet-developer-<uuid>.md`. Each persona writes `packet-<persona>-response-<uuid>.md`, with a `ran` list (the exact steps it ran), a `result`, and a stop block (`outcome: continue`, `complete` or `hold`). Lead reads the response file to decide the next launch. The human does not copy text between sessions.

## RFEs

Judge run 2026-11-27-1041 (summary in `docs/judge/findings/summary-2026-11-27-1041.md`) found places where the code and the spec disagreed, or where the board needed new behavior. The fixes ran as separate uuids:

1. **uuid fe1252fd.** A Developer wrote four RFEs in [`.kiro/specs/zwacs/rfe/`](../.kiro/specs/zwacs/rfe/). Each quotes the current spec text, proposes new text, lists the spec and steering lines to change, and asks open questions.
   - RFE-001: faces assigned round-robin by launch order (finding J11).
   - RFE-002: title, (i) instructions popover and attract mode (J7).
   - RFE-003: rename the alert level to Threat Level.
   - RFE-004: one replay mode, no demo mode.
2. **Human spec edits.** The human edited `requirements.md`, `design.md`, `tasks.md` and three steering files from the RFEs. Git committed the RFEs and those edits together as `8a943b7`. Each RFE's `status:` line records the merge.
3. **uuid 99311ce6.** Four Developer packets applied the RFEs and small board fixes in code and tests. Git committed them as `d8de2a1`, and the docs as `800482e`.

## Property-based tests

40 of the 54 test files under `tests/` use fast-check. Examples from the spec:

- **R6.3**, a higher block rate never produces a calmer Threat Level: `tests/client/status/status.test.ts` ("never gets calmer as block rate rises") and `tests/client/status/alert.test.ts`.
- **R2.8**, replay speed, the gap cap and looping do not change the block rate or Threat Level after any event: `tests/client/status/clock.test.ts` ("block rate and Threat Level after each event equal those at 1x, for any speed and gap cap").
- **R12.3**, each Whacked! panel cell count stays in 0..999, the count after 999 is 0, and each shown count is exactly 3 digits: `tests/client/fallen/timing.test.ts`.

### R12.4 end to end

1. **Requirement.** R12.4 in `requirements.md`: "THE SYSTEM SHALL keep total flashing on the screen, including the HUD pulse (R6.6), within 3 flashes in any second." R6.6 says the same from the HUD side.
2. **Design.** `design.md`, Threat Level HUD: "A shared flash budget with the Whacked! panel's cell flashes keeps the screen within 3 flashes per second (R12.4)."
3. **Test.** [`tests/client/status/flashBudget.test.ts`](../tests/client/status/flashBudget.test.ts), "property: any mix of rates and single flashes stays within the limit in every window". fast-check generates up to 100 random steps. Each step either sets a steady pulse rate between 0 and 5 per second for one of two users, or asks for one flash. After every step, the test checks that the reserved rates plus the flashes granted in the last second are at most 3.
4. **Code.** [`src/client/status/flashBudget.ts`](../src/client/status/flashBudget.ts): `createFlashBudget` uses `FLASH_BUDGET_PER_S = 3` from `src/client/tuning.ts`. `reserveRate` holds a steady rate for the HUD pulse. `tryFlash` grants one Whacked! panel cell flash only when it fits. `src/client/main.ts` creates one budget for the screen. `src/client/status/alert.ts` reserves the HUD pulse rate from it, and `src/client/fallen/timing.ts` asks it once for each cell whose count changes, unless the panel is hidden or reduced motion is on.

## MCP

- **Playwright MCP.** The Judge and panel sessions used it to open the running app, take screenshots and read the console. The three panel agents configure it in their `mcpServers` block, with screenshots written to `docs/judge/findings/screenshots/`. Its logs are in `.playwright-mcp/`.
- **Puppeteer MCP** was tried and removed.
- **GitHub MCP** was not used. The human ran every push by hand.

## Where to look

- [`.kiro/`](../.kiro/): specs, RFEs, steering, hooks and agents.
- [`docs/execution/packet-index.md`](execution/packet-index.md): one row per uuid, with title, status and close.
- Example uuid fe1252fd (finding to RFE to human spec edit to commit):
  - [`packet-lead-fe1252fd.md`](execution/packet-lead-fe1252fd.md)
  - [`packet-developer-fe1252fd.md`](execution/packet-developer-fe1252fd.md), [`packet-developer-response-fe1252fd.md`](execution/packet-developer-response-fe1252fd.md)
  - [`packet-git-fe1252fd.md`](execution/packet-git-fe1252fd.md), [`packet-git-response-fe1252fd.md`](execution/packet-git-response-fe1252fd.md)
  - [`packet-technical-writer-fe1252fd.md`](execution/packet-technical-writer-fe1252fd.md), [`packet-technical-writer-response-fe1252fd.md`](execution/packet-technical-writer-response-fe1252fd.md)
  - [`packet-librarian-fe1252fd.md`](execution/packet-librarian-fe1252fd.md), [`packet-librarian-response-fe1252fd.md`](execution/packet-librarian-response-fe1252fd.md)
  - [`packet-git-record-fe1252fd.md`](execution/packet-git-record-fe1252fd.md), [`packet-git-record-response-fe1252fd.md`](execution/packet-git-record-response-fe1252fd.md)
- Example uuid 99311ce6 (four Developer packets, regression, the commit gate blocking a commit):
  - [`packet-lead-99311ce6.md`](execution/packet-lead-99311ce6.md)
  - [`packet-developer-3a-99311ce6.md`](execution/packet-developer-3a-99311ce6.md), [`packet-developer-3a-response-99311ce6.md`](execution/packet-developer-3a-response-99311ce6.md)
  - [`packet-developer-3b-99311ce6.md`](execution/packet-developer-3b-99311ce6.md), [`packet-developer-3b-response-99311ce6.md`](execution/packet-developer-3b-response-99311ce6.md)
  - [`packet-developer-3c-99311ce6.md`](execution/packet-developer-3c-99311ce6.md), [`packet-developer-3c-response-99311ce6.md`](execution/packet-developer-3c-response-99311ce6.md)
  - [`packet-developer-3d-99311ce6.md`](execution/packet-developer-3d-99311ce6.md), [`packet-developer-3d-response-99311ce6.md`](execution/packet-developer-3d-response-99311ce6.md)
  - [`packet-git-99311ce6.md`](execution/packet-git-99311ce6.md), [`packet-git-response-99311ce6.md`](execution/packet-git-response-99311ce6.md)
  - [`packet-technical-writer-99311ce6.md`](execution/packet-technical-writer-99311ce6.md), [`packet-technical-writer-response-99311ce6.md`](execution/packet-technical-writer-response-99311ce6.md)
  - [`packet-librarian-99311ce6.md`](execution/packet-librarian-99311ce6.md), [`packet-librarian-response-99311ce6.md`](execution/packet-librarian-response-99311ce6.md)
  - [`packet-git-record-99311ce6.md`](execution/packet-git-record-99311ce6.md), [`packet-git-record-response-99311ce6.md`](execution/packet-git-record-response-99311ce6.md)

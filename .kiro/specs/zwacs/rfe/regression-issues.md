<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# Regression issues (running list)

Issues the human found during regression testing. Each one is a candidate RFE. An entry here is not a spec change, a packet or a fix. The human decides which become RFEs and which uuid takes them.

| # | Found in uuid | Issue (human's words) | Spec lines involved | Likely cause | Status |
|---|---|---|---|---|---|
| RI-1 | 99311ce6 (regression before approve git commit) | The zombie images do not keep up with the hits. | requirements.md R12.2, R12.3, R12.4, R12.7 | Behaves as specified. The Fallen panel shows at most one face per second (R12.4), keeps at most 3 queued faces and drops any face older than 2 s (R12.3), while "Confirmed hits" counts every destruction (R12.7). At 20x replay many zombies die each second, so most faces are dropped and the count runs far ahead of the faces. Changing this means changing R12.3 or R12.4. The flash limit in R12.4 is an accessibility limit and should stay. | RFE-005 written in uuid 48dc088e; option B chosen by the human |

## RI-1 alternatives

- **A. Change the pace.** Amend R12.3 or R12.4 so fewer faces are dropped, keeping the R12.4 flash limit.
- **B. Face matrix with a hit count per face (human's idea).** Replace or add to the single-face panel a small grid of the zombie faces, one cell per face in the manifest (10 today, `data/zombie-face-manifest.json`). Each cell shows how many destroyed zombies wore that face. Faces are assigned by launch order (R4.5-R4.6), so every destruction lands in a cell and nothing is dropped. Each cell's count wraps at 999 (RFE-005), so the per-face counts need not add up to "Confirmed hits".
  - Spec lines a B RFE would touch: R12.1 (one face shown), R12.2 and R12.3 (queue and drop), R12.4 (spacing and flash: a cell update must stay within the flash limit, or not flash), R12.6 (placement and size, clear of the HUD, buttons, drawer and the R8.29 popover), R12.7 (the count stays; with cells wrapping at 999 it need not equal the sum of the cells), R12.9 (crossfade), and design.md "The Fallen panel".
  - Rules that stay: the panel gets face indexes only, never a domain (R12.1); counts change no Pi-hole total, game score or Threat Level (R12.8); no pointer capture (R12.6); reduced motion uses no flash (R12.5).
  - Open questions for that RFE: replace the single face or keep it beside the grid; grid size on small screens (R12.6 hides the panel there today); whether a cell highlights when its count changes, and how that fits the 3-per-second flash budget.

## Other extra findings (parked until the planned uuids are done)

| # | Found in uuid | Issue | Where | Status |
|---|---|---|---|---|
| RI-2 | 99311ce6 (Technical Writer) | `CHANGELOG.md` line 25 still names `DEMO_MODE`, to warn that an old `.env` setting is now ignored. | CHANGELOG.md | planned in uuid 48dc088e (Technical Writer, after close) |
| RI-3 | 99311ce6 (Technical Writer) | `docs/architecture.md` "Not built" still lists the replay speed multiplier, which exists. | docs/architecture.md | planned in uuid 48dc088e (Technical Writer, after close) |
| RI-4 | 99311ce6 (Technical Writer) | The dataset is still described as blocked domains only, which R2.13 changed. | docs/architecture.md dataset row, MANPAGES.md `build:demo-dataset` | planned in uuid 48dc088e (Technical Writer, after close) |
| RI-5 | 99311ce6 (Technical Writer) | The Settings row does not mention `info.ts` or `attract.ts`. | docs/architecture.md | planned in uuid 48dc088e (Technical Writer, after close) |
| RI-6 | 5b2d9ecd (Lead, drafting) | `.kiro/gates/close-uuid` is tracked in git. A clone starts with that gate file present. Gate files are meant to be local. | .kiro/gates/, .gitignore | soft close: dropped by the human; gate files are not modified; nothing reads close-uuid |
| RI-7 | 48dc088e (Lead, findings) | `.kiro/steering/prgit` was stray `git add` error output (`error: unknown switch 'C'`), not a steering rule. | .kiro/steering/prgit | removed in uuid 48dc088e |
| RI-8 | 48dc088e (Lead, findings) | The index `packets` lines for fe1252fd and 99311ce6 are out of date: they say not committed, but both were committed as examples in `4197772`. | docs/execution/packet-index.md | planned in uuid 48dc088e (Librarian, after close) |
| RI-9 | 48dc088e (Lead, findings) | The 99311ce6 index entry has no blank line before it. | docs/execution/packet-index.md | planned in uuid 48dc088e (Librarian, after close) |
| RI-10 | 48dc088e (human) | Rename the panel from "The Fallen" to "Whacked!" and show "Whacked!" as its visible title. A naming choice; not a trademark issue. | requirements.md R6.6, R8.29, R12; design.md; tasks.md | RFE-006 written in uuid 48dc088e |
| RI-11 | 48dc088e (Developer, step 1) | The hooks write `close-uuid` and `approve-dispatch` gate files but never remove them. Only `approve-git-commit` is spent, by a commit. | `.kiro/hooks/phrase-gate.sh:83-84`, `.kiro/hooks/commit-gate.sh:222` | soft close: RFE-007 removed by the human; personas, agents, hooks and gates are not modified |
| RI-12 | 99311ce6 (Git) | The commit-gate hook makes the packet-record Git wait for `approve git commit`, while `docs/persona/packet-persona-git.md` (Packet record) says it does not wait. This blocked 710ee38c and 99311ce6. | `.kiro/hooks/commit-gate.sh`, `docs/persona/packet-persona-git.md` | soft close: RFE-007 removed by the human; personas, agents, hooks and gates are not modified |
| RI-13 | 99311ce6 and 5b2d9ecd (Git) | The Git agent did not push although the packet said `pusher: git`, and said its launch prompt told it not to. The launch prompt held only the three Read lines. Likely a conflict between `.kiro/agents/git.md` and the packet. | `.kiro/agents/git.md`, `docs/persona/packet-persona-git.md` | soft close: RFE-007 removed by the human; personas, agents, hooks and gates are not modified |
| RI-14 | 48dc088e (Lead) | The "RI-1 alternatives" B text said the per-face counts add up to Confirmed hits. With counts wrapping at 999 (RFE-005) that no longer holds. | regression-issues.md, RI-1 alternatives B | fixed in uuid 48dc088e (Human patch 2) |
| RI-15 | 5b2d9ecd (Technical Writer) | The write-up's evidence that the hook blocked the 99311ce6 packet-record commit is thin, because the second Git run overwrote the first response. | docs/kiro-write-up.md | soft close: accepted by the human, no action |
| RI-16 | 99311ce6 (Lead) | `docs/handoff/handoff-replay-unify.md` (untracked) asks for two things no uuid covers: a script `scripts/replay-window.sh [start] [stop] [--file <capture.jsonl>]` that writes a playback file for a time window and starts the server on it, with errors stopping the script; and a bundled dnsperf replay file. The human builds the bundled file by hand, outside the submission, so only the script is a candidate. Not bundled in RFE-007, which covers workflow tooling only. | `docs/handoff/handoff-replay-unify.md`, requirements.md R2 | open, candidate RFE (product spec: R2) |

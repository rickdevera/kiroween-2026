<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->
# Technical Writer response
```yaml
kit: gated-workflow
version: 0.1.74
uuid: 99311ce6-294f-4afb-a3ac-447b7d08ff63
packet: docs/execution/packet-technical-writer-99311ce6.md
persona: Technical Writer
```

```
package:
  about: The six docs on the packet's docs line now use Threat Level, describe one replay mode with the R2.1 source rule and the single REPLAY label, document the title, (i) popover and attract mode, and carry a CHANGELOG entry for uuid 99311ce6. The runbook regression checklist is the regression line of packet-git-99311ce6.md.
  comments:
    files:
      - README.md
      - docs/getting-started.md
      - docs/runbook.md
      - MANPAGES.md
      - CHANGELOG.md
      - docs/architecture.md
      - docs/execution/packet-technical-writer-response-99311ce6.md
    notes:
      - Threat Level. Every DEFCON use in the six docs is now "Threat Level", and HUD text reads "Threat Level n: LABEL". CHANGELOG [081bbb20] "shows the DEFCON level" became "shows the alert level". The new [99311ce6] entry says the alert level is now called Threat Level because the hackathon rules do not allow trademarked names, and does not use the old term.
      - Runbook greps. The regression line's two greps would put the old term and DEMO_MODE into docs/runbook.md. The runbook writes them as `git grep -i 'def[c]on' -- src tests` and `git grep -E 'DEMO[_ ]MODE' -- src tests .env.example`. They match the same text as the regression line's patterns, and the file then contains neither name. A sentence says why the brackets are there.
      - One replay mode. README, getting-started, runbook, MANPAGES and architecture state the source rule (REPLAY_FILE, else PIHOLE_URL live, else data/demo-dataset.json, synthetic fallback when it is missing or unreadable), that an empty value counts as unset, the single REPLAY label (REPLAY 20x above 1x), PIHOLE_URL commented out in .env.example, and `PIHOLE_URL= npm run dev:server` or commenting the line out to replay the bundled data. Log lines quoted are the ones in src/server/index.ts and the 3b response: "[replay] Starting replay of the bundled dataset; no Pi-hole configured." and "[replay] Starting replay of the synthetic fallback; no Pi-hole configured and no usable dataset at <path>.".
      - DEMO_MODE is named only in the CHANGELOG [99311ce6] removal entry, which RFE-004 section 6 asks for. That entry also says an old .env that still sets DEMO_MODE is ignored (3b recommendation). No other line in the six docs names DEMO_MODE, DEMO MODE or demo mode. CHANGELOG [20d5bf0c] "demo mode never writes a capture file" became "the synthetic source never writes a capture file".
      - The data file name data/demo-dataset.json, the build:demo-dataset script, src/server/demo/ and "sanitized demo dataset" stay; RFE-004 answer 3 keeps those names.
      - Env tables in README, getting-started, MANPAGES and architecture drop DEMO_MODE. PIHOLE_URL and REPLAY_FILE rows follow tech.md ("Wins over PIHOLE_URL. No default." and the bundled-dataset rule).
      - architecture.md (J9). The data-flow diagram is now a source diagram in R2.1 order plus the shared pipeline. The source list cites selectSource in src/server/demo/select.ts. Modes are live and replay, and speed is sent for file replays only. Backend rows: new "Source selection" row; "Replay source" covers the capture file and the bundled dataset with speed, gap cap, start offset and looping; "Demo source" is now "Synthetic fallback", labelled REPLAY with no speed. Status row and the score sentence use Threat Level and "Your hits".
      - Board. README has a new "On the board" section, and runbook "What to look at on the board" has new bullets: title at top center with (i), label and clock below; popover keys, focus, outside click and map click; attract mode 10 s show, 20 s hide, 60 s idle restart; auto-defense off by default (stored choice wins, perimeter detonation still on); "Your hits" apart from Confirmed hits; favicon. Wording follows the 3c and 3d responses and R8.26-R8.33.
      - CHANGELOG [99311ce6] is dated 2026-11-29 from the commit time of d8de2a1 in .git/logs/HEAD (1795978060 -0600). It lists auto-defense off by default, the "Your hits" label, the favicon and the package description, and its Known gaps come from the 3a-3d "Not run" lines.
      - Runbook regression checklist. The 710ee38c checks are gone. Steps 1-13 are the 99311ce6 regression line as commands and checks.
      - Privacy and examples. Replay examples now use `<capture file>` and "a capture file you choose" in place of data/capture/ paths. replay:start examples use `<date>` and the form YYYY-MM-DDTHH:MM in place of a capture date. The runbook "quiet gap" section no longer cites the local capture's gap length; it uses a generic 10 h example. No domain, client name or address was added.
      - Left unchanged, out of scope for this packet. These are not part of the six scope items: architecture.md "Not built" still lists the replay speed multiplier as not built. architecture.md and MANPAGES build:demo-dataset still describe the dataset as blocked domains only, which R2.13 changed. The Settings row in architecture.md does not mention info.ts or attract.ts. Existing illustrative examples (`pagead2.googlesyndication.com`, `http://pi.hole`, `192.168.1.2`) and data/capture/ paths used as script defaults, capture:summary or build:demo-dataset inputs, and the ORIGINS_FILE copy location were kept. CHANGELOG [755a0f90] keeps the old project name in a history line.
  ran:
    - Read docs/persona/packet-session-generic.md, docs/persona/packet-persona-technical-writer.md and docs/execution/packet-technical-writer-99311ce6.md
    - Read docs/execution/packet-developer-3a-, 3b-, 3c- and 3d-response-99311ce6.md, docs/execution/packet-git-99311ce6.md and docs/execution/packet-git-response-99311ce6.md
    - Read .kiro/specs/zwacs/rfe/rfe-003-threat-level.md and rfe-004-single-replay-mode.md, and requirements.md R2 to R9.4 (R2.1, R2.2, R2.5, R2.7, R6.5, R8.26-R8.33)
    - Read .env.example and src/server/index.ts for the exact log lines and source branches
    - Read README.md, docs/getting-started.md, docs/runbook.md, MANPAGES.md, CHANGELOG.md and docs/architecture.md
    - Read .git/logs/HEAD for the d8de2a1 commit time
    - Edited the six docs with targeted replacements. The SPDX headers and section order stayed. New sections: README "Which source runs" and "On the board"
    - grep (case-insensitive) for demo, defcon, data/capture and 2026- in each doc after its edit
    - Final grep over the six docs for defcon, demo_mode, demo mode, [demo], "demo", `demo` and 2026-11-2xT dates
    - Not run: no shell tool was available in this session, so no prettier --check, markdown lint, git diff or command from the docs was run. The runbook regression steps were not run; they are the human's regression.
  result: The final grep finds no case-insensitive "defcon" in the six docs. DEMO_MODE, DEMO MODE, demo mode and [demo] appear only in CHANGELOG.md line 25, the [99311ce6] removal entry. No capture date matches remain. The SPDX header is the first content in each of the six files.
  recommendation: Check that DEMO_MODE in the CHANGELOG [99311ce6] removal entry is acceptable. If no doc may name it, that line needs rewording. Run the runbook brackets greps once to confirm they print nothing, the same as the packet's patterns.
```

```
blocked: none
outcome: continue
desired outcome: Lead launches the next persona. This session is finished. You stay in the Lead session.
```

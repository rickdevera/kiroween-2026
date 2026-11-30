<!--
  Copyright (c) 2026 Richard Devera
  SPDX-License-Identifier: MIT
-->

# Demo video script

Target length: under 3 minutes (the beats below end at 2:50).

## Before recording

- **Record on the bundled dataset.** Leave `REPLAY_FILE` and `PIHOLE_URL` unset so the backend replays `data/demo-dataset.json`. A real capture shows LAN addresses and your own domains in the Insights drawer. The bundled dataset holds no client or device name and no real allowed domain.
- Choose a start time and a speed. For example:

  ```bash
  REPLAY_START_MS=$(npm run -s replay:start -- <date>)
  export REPLAY_START_MS
  REPLAY_SPEED=20 npm run dev:server
  ```

  Then run `npm run dev:client` and open the board. The label should read **REPLAY 20x**.
- Use a fresh browser profile, so auto-defense is off (its default) and the first shots on screen are yours.
- Have the repo open in Kiro, and stage a small throwaway change for the commit-gate beat. Do not type `approve git commit` in that session.

## Beats

| Time | On screen | Say |
|---|---|---|
| 0:00 - 0:15 | The full board loading: world map, house, the **REPLAY 20x** label and the replay clock under the title. | "ZWACS shows the DNS queries your Pi-hole blocks as zombies flying at your house. This is a replay of recorded traffic, so it runs without a Pi-hole." |
| 0:15 - 0:35 | The title `ZWACS · Threat Level Dashboard`. Attract mode opens the instructions popover by itself. Close it, then click (i) to open it again. | "On load, the board shows how to play. Click a zombie to fire. Arrows and Space work too." |
| 0:35 - 1:05 | Aim the crosshair and shoot several zombies. Candy-corn missiles, explosions, `Your hits` going up, and in the Whacked! panel at the left edge, the 3-digit count under each destroyed zombie's face rising, with Confirmed hits below. | "Each zombie starts at its tracker company's home country. Every one is destroyed before it reaches the house, which is Pi-hole doing its job. You can shoot them down early." |
| 1:05 - 1:25 | The HUD in the corner: `Threat Level n: LABEL` and the Pi-hole totals. If the level reaches 2 or 1, show the border cue and the pulse. | "The Threat Level comes from the block rate over a rolling window. Replay speed does not change it." |
| 1:25 - 1:45 | Press `i` to open the Insights drawer: top blocked domains, top tracker companies, the plain-language summary. Select one item. | "Insights says what the zombies mean: which trackers, which companies, where they come from." |
| 1:45 - 2:05 | In Kiro, `.kiro/specs/zwacs/requirements.md` scrolled to R12, then `design.md`. | "The spec is in EARS form, written outside Kiro so the spec author and the implementer stay independent." |
| 2:05 - 2:20 | `.kiro/specs/zwacs/rfe/rfe-003-threat-level.md`: current text, proposed text, files to update. | "When a Judge panel of Kiro agents found gaps, each one became an RFE. I edited the spec from it, and then the code followed." |
| 2:20 - 2:35 | `.kiro/steering/` file list, then `tech.md` privacy rules and `license-header.md`. | "Steering keeps every session on the same rules: queried domains never leave the backend, and every file is MIT." |
| 2:35 - 2:50 | `.kiro/hooks/commit-gate.sh`, then ask the agent to commit the staged change. The hook prints `blocked: git commit waits for the human to type approve git commit as their own line in the Lead session`. | "And no agent commits on its own. The commit waits until I type approve git commit." |

## After recording

Unstage or discard the throwaway change from the commit-gate beat.

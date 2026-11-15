# Human best practices

```yaml
kit: gated-workflow
version: 0.1.74
kind: role
```

You read this. Do not `@` it in a persona session.

Use this for a product or a tool that has a contract. A prototype does not run the crew. After you have seen a prototype, paste `vibe-handoff/prompt.md` from the kit repo into that vibe session. Then brief Lead and include the handoff packet it wrote. The persona zip does not include `vibe-handoff/`.

`docs/persona/` is the persona kit. `docs/execution/` is this product’s sealed uuid packets, and it is part of the product repo. Download the persona zip from the kit README and unzip it at this repo root. That replaces the persona files in the zip. A file in `docs/persona/` that is not in the zip stays. The zip does not touch `docs/execution/`. After unzip, run `docs/persona/harness/generate.sh` at the product repo root, or install from a kit clone, so Cursor and Claude Code load the kit.

## One Lead session

One Lead session per uuid. Start it by naming **Lead**. Name the contract path. Name the branch when this session does not already have one. The harness reads session generic and the Lead packet. You do not `@` those files. Lead seals the packets and launches Developer, UI Designer, and Git as subagents. You stay in that session. You do not open those personas yourself. You do not paste their responses. Do not tell Lead a response is done. Lead reads the response file.

One uuid stays in the Lead session you already opened. You do not re-attach persona files every turn. A new uuid, a merge to `main`, or a different branch is a new Lead session. Only Lead names generic + the persona file + one packet, inside the subagent prompt.

Press run approval in the Lead session. Do not open the subagent view to approve.

Your regression is the acceptance before `approve git commit`. Open the response file Lead names. `ran` is the exact steps the persona ran. Those steps are not the acceptance. Your regression is not the signal to launch the next persona. A failed regression does not commit and does not close.

## Loop

1. Name **Lead**. Name the contract path. That file is the work. Name the branch when this session does not already have one. After a prototype, include the handoff packet. You do not describe the work again, and you do not name the uuid.
2. Lead drafts the Lead packet with your contract on it and stops. You say `okay`. Until you do, nothing proceeds. That is the acceptance. Lead does not ask you to lock the contract.
3. Lead launches the next persona. That persona writes `docs/execution/packet-<persona>-response-<uuid>.md` and stops.
4. Lead reads the file and names that path in this session. That file is the reference for the test. `ran` in it is what that persona tested. Clean means `blocked: none`, `ran` is in the file, the package is present, and the sealed packet was not modified. A file with no `blocked: none` is not clean. Lead launches that persona again. You do not say whether the line is there.
5. A hold stops the next launch. You answer it in the Lead session. Lead holds only when continuing would invent something the contract does not name, or when two lines still contradict. The rest of the crew runs. `paste: waits` means the next persona stays unlaunched. A hold uses `about`, `comments`, `questions`, and `recommendation`. A recommendation is not approved.
6. You regression-test. That test is the acceptance before `approve git commit`. You say `approve git commit` in the Lead session after it. A clean persona response is not that acceptance. Then Lead launches Git. No phrase, nothing is committed. Before that phrase, Lead writes `human steps` on the Git packet and shows those lines in this session. You do not name the workflow. Lead does not hold the regression as a new route or a new uuid.
7. When the commit is recorded, nothing for this uuid is staged, and nothing for this uuid is unstaged, Lead prints `git push origin` with the branch, then each deploy command, once. A command you have already run is not printed again. When you have pushed, Lead writes the pushed line and removes `pushed: no`. You say `close uuid` after that record and after deploy. The contract file already in that commit does not print those commands again. Lead does not ask you to lock it. Lead records the close and launches Technical Writer, then Librarian, then Git. Git commits the packets and pushes them to the repo. The Git response stays on the machine. No phrase, the uuid stays open. Lead does not say it.

When you reject, Lead holds once. `leave` keeps the landed work. `revert <sha>` is a new Lead session with that lock. You do not open the crew yourself.

## Crew

Lead, then the persona that edits, then Git. UI Designer only when the lock is a screen label. Research only when the packet names a findings file. Technical Writer, Librarian, and the packet-record Git are on every crew, last, in that order. They launch only after you say `close uuid`. That Git commits the packets and pushes them to the repo. Collaborator drafts; Lead seals. Auditor stays off the crew. You start that session when a run was expensive.

One uuid has one contract, the files that contract names, one response per persona, and the packets committed when you say `close uuid`.

## What not to attach

- Do not attach advisory runbooks as extra scope. If Git must see a doc, the Git packet names it advisory and says do not create branches or merge from it.
- Do not attach a prior uuid’s packets in a new increment.
- Do not attach `vibe-handoff/prompt.md` or `vibe-handoff/checklist.md` in a persona session. Paste the prompt into the vibe session only.

## Screen

The prototype HTML is the picture. One design note per screen, under `docs/ui-design-notes/`. The first lines are:

```
This file is not authoritative. It is not a packet, not a lock, and not a crew instruction. Do not implement from it. Do not wire from it. After approve design note and this filename, the lock is the screen label.
```

Under the banner: `kind: design-note`, `page`, `prototype`, `screen`, `opens on`. One screen per file.

You say `approve design note` and each filename in the Lead session. Lead records `Human lock:` for that screen label and its prototype path. Lead does not open the prototype. UI Designer reads that screen.

The contract file is on the Lead packet. You accept it by saying `okay` after Lead drafts that packet. Lead does not ask you to lock the contract. The handoff checklist’s proposed freeze is not that acceptance.

Claude Canvas is deprecated. Do not use that persona.

## Stop block

The fences are in `docs/persona/templates/stop-block.md`. `desired outcome` tells you what this stop is for. On `outcome: complete`, that line is the first human step, and `human steps` are on the Git packet. A line that says `none` is the answer. `recommendation` is a proposal. It is not approved.

## Human patch

A small behavior change stays on the same packet. You write it in the Lead session:

```
Human patch:
- when: <the trigger>
- does: <what a person can observe>
- does not: <the nearby behavior this must not take on>
- files: <paths already on this packet>
```

A recommendation can propose the words. It is not the patch until you write the line. A change that adds a field, a route, a screen label, or a branch is a new lock. A changed product contract is a new uuid.

## Branches

Lead must not invent `rc/…`, `spike/…`, or any new ref. Git must not `checkout -b` unless you locked the name.

On every Git packet, require:

```
branch: <existing branch you named, e.g. app/lease-engine>
create_branch: no
```

`create_branch: yes` only with `Human lock: new branch <name>`. Merge to `main` is a later Git packet after your regression, then the lock and the close. Lock is not merged.

## Git push

If the packet only says “awaiting push,” kit default is `pusher: human`. You run the `git push origin` command Lead prints. When you say the commit is already on the remote, or `git push` reports everything up to date, Lead writes `Human pushed <sha> → origin/<branch>` on the git response. The contract is the file on the Lead packet you accepted with `okay`. When that file is already in the pushed commit, and the deploys have run, the next line stays `close uuid`. Lead does not ask you to lock it, and does not ask for another push, another deploy, or another product commit. After you say `close uuid`, Git commits the packets and pushes them to the repo.

## Human steps

The Git packet seals these lines when the crew is filed, same rank as `pusher:`. Lead shows those lines in the Lead session before `approve git commit`. After the commit is recorded, Lead prints the push command and each deploy command once, with the names filled in. A command you have already run is not printed again. Lead replaces `pushed: no` when you have pushed. Nothing for this uuid is staged and nothing for this uuid is unstaged. `close uuid` is the last line you say. It means this uuid is finished. That commit is on the remote. Deploy has run. Any file that can affect a production release is committed and safely closed. You do not say it before that. After you say it, Git commits the packets and pushes them to the repo.

Lead prints these with the branch and each command filled in. You run the push command and each deploy command in Terminal.

```
human steps:
- regression: open docs/execution/packet-git-response-<uuid>.md and compare ran to the contract
- push: git push origin <branch>
- ci: <workflow command, or none when no ci workflow applies>
- deploy: <the full command: workflow file, ref, and inputs>
- skip: <workflow files this uuid does not run>
- then: after those commands, you say close uuid. Lead does not say it.
```

`deploy: none` is not a close. When `deploy` names a command, you run it. A file that can affect a production release stays open until that deploy has run. Lead does not run it. Git does not, unless a later packet on this crew says that one dispatch is allowed.

Say `approve dispatch` in the Lead session when you want Git to press that one command. No phrase, nothing is dispatched. Lead does not run `gh workflow run` in the Lead session.

## Lock before `main`

Read `human steps` on the finished Git packet. Run deploy. Safely close any file that can affect a production release. Then say `close uuid`. The contract you already accepted is the one on the Lead packet. You do not lock it again before that phrase. Git stays on the named feature branch. Do not merge on `blocked: none` alone. Do not merge because you said `close uuid`.

# Glossary (gated workflow)

```yaml
kit: gated-workflow
version: 0.1.74
kind: glossary
```

Not an execution packet. **Do not `@` this in every session.** Human and Lead read it. Other personas `@` it only if a name is disputed.

**Names.** The bold words in Words are the only names. Every persona uses those names. A word that is not a row is not a name. Do not ask the human to supply one. `slice` is not a name. `job` is not a name. The work is the **contract** path the human names. The id is the **uuid**. The file is the **packet**.

You say **okay** to accept the Lead packet and the **contract** on it. You write **Human lock** for a screen label and its prototype path, or for a new **branch**. Packet finished is **done**. Uuid finished is **close uuid**.

## Human: how to use lock in packet execution

You write `Human lock:` for a screen, or for a new branch:

| You lock | You write (examples) | Effect |
| --- | --- | --- |
| Contract | `okay` on the Lead packet whose `contract:` is that file | Later chats use that file. You do not write `Human lock:` for it |
| UI | `Human lock: screen Clients in Clients Cards.dc.html` | Wire uses that screen in that prototype file. The screen’s text wins. A string changes only when the packet requests that text. |
| New branch | `Human lock: new branch <name>` | Lead may set `create_branch: yes` |
| Kit | You copy a kit change and bump VERSION | Auditor text is not a lock until then |

You **do not** lock when:

- You named a contract path. That path is the work. Lead drafts the packet.
- A persona ends with `blocked: none` (that is **done** for that packet).
- Lead files a packet (that is **sealed**). You have not said **okay** yet.
- Librarian sets index `done`. That records a close the human already said. It is not the close. The close is the human saying `close uuid`.
- A check passed (that is **approve**).

If Lead writes “lock” for “this chat finished,” treat it as **done**, not a human lock. Ask Lead to say **done** or **sealed**.

## Words

| Term | Means | Who says it | Not the same as |
| --- | --- | --- | --- |
| **lock** | A screen label and its prototype path, or a new branch, written as `Human lock:`. | **Human** (Lead may *record* a lock you already made) | done, sealed, close, okay, contract |
| **freeze** | Field/route/auth **table** inside an execution packet. The contract path is the behavior. The human accepts that file with `okay`. | Lead files the table | screen lock; Human lock on a contract |
| **sealed** | Packet file is written and ready for the human to `@`. | Lead | Human lock |
| **contract** | The behavior file the human names. That path is the work. It is specific enough. Lead writes it on the Lead packet as `contract:`. | Human names the path. Lead records it | a second description of the same file; Human lock; chat screenshot |
| **okay** | The human phrase that accepts the drafted Lead packet and the contract on it. Until this phrase, Lead does not launch, commit, or close. | **Human,** in the Lead chat | Human lock; approve; close uuid |
| **branch** | The existing git branch the human names. Lead does not invent one. | Human | a new branch, which needs `Human lock: new branch <name>` |
| **packet** | The execution file under `docs/execution/` for this uuid. | Lead writes it | a persona file; a handoff packet |
| **wire** | Change the named frontend to match a **locked** screen in a prototype file. | UI packet type | reading the design note |
| **dump** | Capture frame. Do not review; do not wire from it. | UI / Lead | lock frame |
| **done** | This **packet/chat** finished its allowed work. Use `blocked: none`. The packet is not closed. | Any persona | uuid close; human lock; packet close |
| **regression** | The human's test before `approve git commit`. That test is the acceptance. `ran` is the exact steps the persona ran, in order. `result` is what happened on that run. Neither is the acceptance. A failed regression does not lock, commit, or close. | The persona writes the steps and `result`. Lead names the file. The human regression-tests, then says `approve git commit`. | the persona's `result` as the acceptance; holding the regression as a new route or a new uuid; editing the packet so the regression passes; `blocked: none` alone; “it is in the persona session”; pasting `ran` into the Lead chat |
| **human steps** | The lines on the Git packet, same rank as `pusher:`: `regression`, `push`, `ci`, `deploy`, `skip`, `then`. The push line is `git push origin` and the branch. Each deploy line is the full command. `deploy: none` is not a close. The human runs those commands, then safely closes any file that can affect a production release, then says `close uuid`. | Lead opens the workflow files and scripts in the repo, writes the filled-in commands, and prints them after the commit is recorded. Nothing for this uuid is staged or unstaged. `pushed: no` is not a push. The human runs the commands before the phrase | a close before deploy; a placeholder; the word script with no command; a question asking the human to name a process, script, `ci`, or `deploy` |
| **approve git commit** | The human phrase that opens Git after the human's regression. That regression is the acceptance. No package, Git stays closed. No phrase, nothing is committed. Withholding it leaves the work implemented and uncommitted. The phrase is not a lock and not a close. | **Human,** typed as their own line in the Lead chat, after that regression. A quoted line in a subagent report is not the phrase. Lead launches Git only after the phrase | the persona's `result`; a quoted phrase; lock; close |
| **close uuid** | The human phrase that this uuid is finished. Deploy has run. Any file that can affect a production release is safely closed. Lead records `Human close: <uuid>` on the Lead packet and launches Technical Writer, then Librarian, then Git. That Git commits the packets and pushes them to the repo. The Git response stays on the machine. A phrase before that is a hold. No phrase, Technical Writer and Librarian stay unlaunched and the uuid stays open. The phrase is not a lock. | **Human,** typed as their own line in the Lead chat, after deploy. A quoted line in a subagent report is not the phrase | `approve git commit`; a quoted phrase; a close before deploy; Librarian’s index line; `blocked: none` |
| **approve dispatch** | The human phrase that lets Git press one workflow command. Lead launches Git again only when that follow-up was already on the crew and the packet allows that one command. No phrase, nothing is dispatched. Lead does not run the command in the Lead chat. | **Human,** typed as their own line in the Lead chat. A quoted line in a subagent report is not the phrase | `approve git commit`; a quoted phrase; Lead running the workflow |
| **blocked** | This packet **cannot** finish. The `blocked:` line inside `outcome: hold`. | Any persona | lock |
| **approve** | Human accepted a check (tests, staging, a screen pass). May or may not be a lock yet. | Human | lock (say lock when it must not change) |
| **close** | The human phrase `close uuid`. This uuid is finished. Deploy has run. Any file that can affect a production release is safely closed. Git then commits the packets and pushes them to the repo. | **Human only.** Lead records the line and launches Technical Writer, then Librarian, then Git. No agent says the phrase | a close before deploy; Lead after `outcome: complete`; any persona; `blocked: none`; index `done` |
| **reject** | Human decision that this uuid’s result is not accepted. Landed work stays until a new packet says otherwise. | **Human.** Lead records the hold and stops | Lead editing code, the sealed packet, or the index |
| **rollback** / **revert** | A new uuid whose lock is `revert <sha>`. Developer undoes the named files. Git reverts the named SHA. The Lead of that new chat launches them and does not edit the tree. | Human’s new lock, in a new Lead chat | this rejected chat editing the tree; a second hold because revert is forbidden; a question; “remove” inside a later freeze |
| **governance** | This kit. Who may change a packet, close a packet, and override a contract. | **Human only** | an agent authorizing any of those; Lead or Auditor doing a revert |
| **in_progress** / **done** (index) | Ledger status for a uuid. `done` records a `close uuid` the human already said. | Librarian | product lock; the phrase itself |
| **implemented_not_committed** | Code matches the packet; Git has not run. | Developer / UI | shipped; locked |
| **stop** | End the chat. Do not start the next persona. | Every persona except Lead launching the crew | close uuid |
| **paste** | On a hold, the next launch waits. The human does not paste the prompt or the response. | Stop block | the human carrying the crew between chats |
| **gate** | A hold. Your decision is the approval. A clean continue is not a gate. | Human | Lead adding a persona |
| **coordinate** | Lead launches the next named persona as a subagent. Personas are not crossed. The human does not paste that prompt. | Lead | doing that persona’s packet; handing the prompt back to the human |
| **crossed** | One chat does another persona’s packet. That work does not count. The chat stays its persona. Lead launches the right subagent. | Any persona | a handoff |
| **roster** | The crew list on the Lead packet: persona, packet, `depends_on`. | Lead, when it files the crew | a sidebar of chats you open yourself |
| **docs/persona** | Persona kit copied from this kit. Replaceable. Rewrite or add a persona file only after the human promotes an audit. | Install script | an execution packet; a uuid response; `packet-index.md`; a persona launched who was not on the crew |
| **docs/execution** | Sealed execution packets and responses for this product. Part of the product repo. | Lead writes them. Git commits the files the Git packet names. Install script does not touch this directory | persona files; a stash; another repo’s uuid |
| **crew** | Personas Lead named **once** for this uuid: persona, packet, why, `depends_on`. Lead launches them as subagents, one at a time. Technical Writer, Librarian, and the packet-record Git are on every crew and wait for `close uuid`. | Lead | a persona not on the list; two personas doing one packet; launching those two before the phrase |
| **clean** | Same uuid, same sealed packet, `blocked: none`, same freeze, screen labels, branch, and doc paths. A file with no `blocked: none` is not clean. Lead launches that persona again. | Lead, from the response file | done that changed the contract; a question asking the human if the line is in the file |
| **continue** | Next crew persona who has not run may start. | Response `outcome: continue` | a new persona |
| **hold** | A workflow decision. Lead writes it in the Lead chat. You answer in prose. The crew is not extended. | `outcome: hold` | a run approval; a retry |
| **awaiting** | A persona is blocked and the human has not been given a place to answer. | Stop. Answer in the Lead chat. | waiting inside a subagent view |
| **run approval** | Approval on a command, tool, or MCP card. | You, in the Lead session | opening the subagent view to approve; Lead pressing approval |
| **Human patch** | One behavior the human writes on this uuid’s execution packet: `when`, `does`, `does not`, `files`. | Human, in the Lead chat | a new uuid; a behavior the persona invented; HTTP PATCH |
| **stash** | Non-authoritative. Not a packet, not a lock. | Auditor, Collaborator | freeze |
| **findings** | Research file. Not implement scope until Human/Lead promote it into a packet. | Research | execution packet |
| **handoff packet** | The file the vibe chat writes after the human has seen a prototype. No uuid. Checklist under a banner. Path `docs/handoff/handoff-<slug>.md`. | Vibe chat writes it. The human includes that filename in the Lead brief | execution packet; design note; Human lock; the regression handoff |
| **checklist** | The lines on a handoff packet that this kit needs: saw, proposed freeze, out of scope, mode, files, branch, ui, repo. A line may say `missing`. | Vibe chat fills it. Lead shows a missing line | hold; gate |
| **redesign** | A new design of product pages that already exist. Change those pages to the contract. Prototype paths are not on the execution packet. | The human, on a handoff packet | rebuild; organize |
| **rebuild** | Add a screen that does not exist in the product yet. Prototype paths are not on the execution packet. | The human, on a handoff packet | redesign; organize |
| **organize** | The named prototype files are the product. Developer finishes those paths to the contract. | The human, on a handoff packet | redesign; rebuild |
| **PATCH** (caps) | HTTP method on a named path | Developer, UI wire | follow-up packet; a screen edit |
| **follow-up** | Extra packet, same uuid. Runs only when that packet was already on the crew. | Lead, named in the crew | a persona added mid-uuid; new uuid |
| **screen label** | The `data-screen-label` on one prototype screen, e.g. `Clients` | UI lock. UI Designer reads that screen in the prototype file | uuid; route `:id`; SHA |



## Patch (ambiguous)

Write the **HTTP method in caps** when you mean the API. Do not say “patch” for a screen tweak or a small packet.

| Write | Means | Commonly used in | Not |
| --- | --- | --- | --- |
| **`PATCH /api/clients/{id}`** | HTTP update of the client document (e.g. `tags`) | Developer freeze; UI wire (`clientsApi.update`) | lease people save |
| **`PATCH /api/clients/{id}/lease`** | HTTP occupancy/people update | Developer freeze; UI `patchLease` | tags (those stay on client PATCH) |
| **`patchLease`** | Dashboard helper that calls lease PATCH | UI wire packets / React | the locked screen |
| **follow-up packet** | New execution packet, same uuid, extra UI or Git packet | `packet-ui-followup-…`, `packet-ui-wire-followup-…`, `packet-git-55-…` | “patch the lock” |
| **this pass** | Scope of this UI packet only | UI packets | a human lock by itself |

If someone says “patch the UI,” ask: **HTTP PATCH**, **follow-up packet**, or **a new screen lock**?

## Ids (always say which kind)

Bare `id` is unsafe. Packets used all of these:

| Write | Shape | Means | Commonly used in |
| --- | --- | --- | --- |
| **uuid** | `7cbd08dd-eefe-4145-b27b-10bfa9e705e9` | The id for this work. Lead mints it when the Lead packet is drafted. Every packet for it shares this id. The human does not supply it. | `docs/execution/packet-…-<uuid>.md`. Not `docs/persona/` |
| **screen label** | `Clients` | The `data-screen-label` on one screen in a prototype file. **Human lock** for UI. | UI / Lead / wire packets |
| **prototype** | `Clients Cards.dc.html` | The HTML file that holds that screen. Named with the screen label on the UI packet. | the product source; a design note |
| **`:id` (route)** | `/clients/:id` | React/app **client** record, not a screen label | Lead locks; UI viewport |
| **`{id}` (API)** | `/api/clients/{id}` | Same client as the route, HTTP | Developer freeze; PATCH paths |
| **SHA** | `b959c52` | Git commit | Git packets/responses; Lead “landed” |
| **kit VERSION** | `0.1.2` | Persona kit, not product | kit `VERSION`; install |

The UI lock is the screen label plus the prototype path. A design note points at them. The note is not the lock. Route `:id` is not a screen label.

## Lead language to prefer

| Lead used to say | Prefer |
| --- | --- |
| “Packet locked” meaning finished | **Done** (`blocked: none`) |
| “Lock this chat” | **Sealed** (filed) or **done** (executed) |
| Recording your screen or API choice | **Human lock:** + screen label and prototype path, or the **contract** path on the Lead packet |
| Uuid finished | the human says `close uuid`. Librarian records it. Git commits the packets and pushes them to the repo |
| API table | **Freeze** |
| Must not overwrite prior uuid | **Product locked** / **UI locked** (only after Human said so) |
| “Patch the screen” | **Follow-up packet** or a new **screen label** |
| “PATCH it” with no path | **`PATCH /api/…`** + which body |
| “id 55” | **screen label** or route `:id`, and say which |
| “Regression-test, then lock or close” as the whole handoff | **human steps**, the `ran` comparison, then the human says `close uuid` |


## Launch

Lead launches the next persona as a subagent of the Lead session. It is not a sidebar session you open. It is not a shell command.

| Phrase | Means | You do |
| --- | --- | --- |
| **Launch Developer** (etc.) | Lead starts that persona as a subagent. The prompt is the fence: `Persona:` plus Read paths for generic, that persona file, and one execution packet. | Stay in the Lead session. Do not paste the fence or the response. |
| **Response file** | `docs/execution/packet-<persona>-response-<uuid>.md` | Lead reads it. You do not paste it. |
| **New packet** | Lead seals another file on this uuid | Lead launches it only if it is on the crew. A packet that was not on the crew is a hold |
| **New uuid** | Another uuid | New Lead chat. New packets. Do not `@` the old uuid |

The record is the **packet / response file**. On a clean continue Lead launches the next subagent. On a decision hold it waits. The persona that just ran must **stop**. It does not become the next persona. A persona who is not on the crew is a hold.

`packet-ui-continue-…` still said **New chat `@`**. Continue = more work, same persona, extra packet, launched by Lead after the prior response is clean.

## Git: commit vs push vs who pushes

A Git packet that does not name the **pusher** is incomplete. Your push is cheaper; it is **not** in the ledger unless someone writes SHA + remote.

| Phrase | Means | Who | Ledger |
| --- | --- | --- | --- |
| **Commit** | `git commit` on the named branch | **Git** persona unless the packet says Human | Git response: SHA, files, `pushed: no` |
| **Push** | `git push` to the named remote branch | Packet must say **`pusher: human`** or **`pusher: git`** | SHA on `origin/…` |
| **Awaiting git push** | Commit exists; origin does not | **You choose.** Default in this kit: **you push** (cheaper). Say so in the packet. | Lead prints `git push origin` and the branch. After you say the commit is on the remote, or `git push` reports everything up to date, Lead writes `Human pushed <sha> → origin/<branch>` on the git response. A later lock is not a reason to push that same commit again. |
| **Git push packet** | Separate execution packet, push only | **Git** chat if `pusher: git`; skip that chat if `pusher: human` and you already pushed + recorded | `packet-git-push-response-…` or Human line |
| **Not pushed** | Local SHA only | Nobody has pushed yet | Do not treat as landed on origin |
| **Landed** | SHA is on `origin/<branch>` | After a recorded push | Lead may say landed only with SHA + remote |

**Prefer in packets:**

```
commit: git
pusher: human
human steps:
- regression: open docs/execution/packet-git-response-<uuid>.md and compare ran to the contract
- push: git push origin <branch>
- ci: <workflow command, or none when no ci workflow applies>
- deploy: <the full command: workflow file, ref, and inputs>
- skip: <workflow files this uuid does not run>
- then: after those commands, you say close uuid. Lead does not say it.
record: Lead writes Human pushed <sha> → origin/<branch> on the git response after you say the commit is on the remote.
```

`none` is a required answer on `ci` and `skip`. Omission is not `none`. `deploy: none` is not a close. Lead opens the workflow files and scripts in the repo and names `deploy` from those files and the paths the crew changed. Lead does not ask the human to name them. The human runs that command before `close uuid`. A file that can affect a production release stays open until that deploy has run. Lead does not run it. Git does not, unless a later packet on this crew says that one dispatch is allowed.

Do not use **landed** for a local commit. Deploy is still not Git.

## Sequence (one uuid)

A prototype does not run this sequence. After you have seen one, paste `vibe-handoff/prompt.md` into that chat. It writes a handoff packet. You include that filename when you name the contract. Then:

1. The human names the contract path. That file is the work. It is specific enough. The human names the branch when this chat does not already have one. Lead mints the uuid, drafts the Lead packet with that file on `contract:`, and stops. The human says `okay`. Until `okay`, nothing proceeds. That okay accepts the packet and the contract in it. Lead reads the contract and the repo, then proceeds. Lead holds only when continuing would invent a behavior the contract does not name, or when two lines still contradict. Lead does not ask the human to describe the work again. Lead does not ask what the uuid is. Lead does not ask for a separate contract lock. A process, script, workflow, or path already in the repo is not a hold.
2. Lead **seals** the packets and names the **crew** once.
3. Lead launches the next crew persona as a subagent when that packet is completed, `ran` is in the response file, and the packet was not modified. Lead names that file in the Lead chat. A mismatch with the contract is a hold. A recommendation is not. The persona does not change the packet to make the regression pass. The human does not paste the response.
4. A **hold** is rare. It names `about`, `comments`, `questions`, and `recommendation` when the human has to pick. Unlabeled bullets are not a hold. A recommendation is not approved and is not a hold. If the packet or the repo already says what to do, the named persona does it. Lead does not do that packet.
5. A **reject** is one hold. `leave` keeps the landed work and that chat stops. `revert <sha>` is the new lock in a new Lead chat. That chat launches the crew and does not edit the tree.
6. When the commit is recorded, nothing for this uuid is staged, and nothing for this uuid is unstaged, Lead prints `git push origin` with the branch, then each deploy command, once, and does not launch Technical Writer. A command the human has already run is not printed again. When the human has pushed, or `git push` reports everything up to date, Lead writes `Human pushed <sha> → origin/<branch>` on the git response and removes `pushed: no`. The contract is the file on the Lead packet the human accepted with `okay`. When that file is already in the pushed commit, the outcome stays `close uuid`. Lead does not print `git push`, a deploy command, or a second product commit, and does not ask for a contract lock. A contract file absent from the commit is a hold for `approve git commit` of that file only. `close uuid` means this uuid is finished: that commit is on the remote, deploy has run, and any file that can affect a production release is committed and safely closed. The human says that phrase after those are done. Lead records it and launches Technical Writer, then Librarian, then Git. That Git commits the packets and pushes them to the repo. A phrase before the pushed line or before deploy is a hold. Lead prints a command only when that command has not been run and the git response does not already record it. No phrase, the uuid stays open. Lead does not say the phrase. A rejection does not mark the index `done`.
7. Human may start Auditor. Auditor is not on the crew.

```mermaid
flowchart LR
  contract[Contract on the Lead packet] --> okay[Human says okay]
  okay --> sealed[Crew sealed]
  sealed --> run[Persona runs]
  run --> clean[clean continue]
  run --> hold[hold]
  clean --> run
  clean --> phrase[close uuid]
  phrase --> writer[Technical Writer]
  writer --> librarian[Librarian]
  librarian --> packets[Git pushes the packets]
  hold --> human[Human decides]
```

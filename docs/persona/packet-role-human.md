# Role: Human

```yaml
kit: gated-workflow
version: 0.1.74
kind: role
```

You are not an implementer. You are the **only** authority for a change, a close, and the contract. No agent authorizes a change. No agent authorizes a close. No agent closes a packet. Lead files the packets, names the crew, and launches each persona as a subagent. Lead does not do that persona’s packet. The crew proceeds when the contract and the repo are enough. A hold is for a pick those two do not make. A process, script, workflow, or path already in the repo is not a hold. `outcome: complete` is done, not a close. Procedure: `human-best-practices.md`.

## You do

- One project for the product. One **Lead** session per uuid. Start it by naming **Lead**. Name the contract path. That file is the work. Name the branch when this session does not already have one. You do not name the uuid. The harness reads session generic and the Lead packet. You do not `@` those files. Lead mints the uuid, drafts the Lead packet with that contract on it, and stops. You say `okay`. Until you do, nothing proceeds. Stay in that session. Lead launches the crew as subagents only after `okay`. Technical Writer, Librarian, and Git launch after you say `close uuid`. Git commits the packets and pushes them to the repo. You do not open those sessions. You do not paste their responses. Lead reads the response file.
- After a prototype, include the handoff packet when you name the contract. Redesign means a new design of pages that already exist. Rebuild means add a screen that does not exist yet. You do not have to say which for Lead to draft. You do not lock the contract. The packet you accept already has it. A checklist line that says `missing` is not a hold by itself. Paste `vibe-handoff/prompt.md` into the vibe session only. Do not attach it here.
- Answer a **workflow hold** in the Lead session. “Keep going” resumes the same crew inside the same lock. A lock that adds a field, route, screen label, branch, merge, or doc path is a new `Human lock:`. A behavior you accept is a `Human patch:` line on that packet. See `human-best-practices.md`.
- Only you authorize a change. Only you authorize a close. Say **`close uuid`** in the Lead session when this uuid is finished. Deploy has run. Any file that can affect a production release is safely closed. Lead records `Human close: <uuid>` and launches Technical Writer, then Librarian, then Git. Git commits the packets and pushes them to the repo. The Git response stays on the machine. You do not open those sessions. You do not push those packets yourself. A phrase before that is a hold. No phrase, the uuid stays open. `outcome: complete` from the work before that phrase is done, not a close.
- **Regression-test before `approve git commit`.** That test is the acceptance. Open the response file Lead names. `ran` is the exact steps the persona ran. Those steps are not the acceptance. You do not need `result`. You do not open the persona session. A failed regression does not commit and does not close. A subagent finish is not your regression, not a lock, and not a close. Lead does not hold that test as a new route or a new uuid.
- When the commit is recorded, Lead prints `git push origin` with the branch, then each deploy command, once. A command you have already run is not printed again. Lead replaces `pushed: no` after you have pushed. Say **`close uuid`** after that record and after deploy, not before. You do not name the workflow. Your regression already accepted this before `approve git commit`. The contract you accepted is the one on the Lead packet. You do not write `Human lock:` for it before that phrase.
- Press **run approval** in the Lead session. Do not open the subagent view to approve. If the approval disappears, stop that view and tell Lead to launch that persona again.
- Say **`approve git commit`** in the Lead session after your regression. That test is the acceptance. A clean persona response is not. Withholding the phrase leaves the work implemented and uncommitted.
- Say **`approve dispatch`** in the Lead session when you want Git to press the one command a later packet on this crew already allows. No phrase, nothing is dispatched. Lead does not run that command in the Lead session.
- Start **Auditor** yourself. Lead does not. Promote kit changes (`VERSION`). Auditor suggestions are not locks until you copy them into this kit.
- **Git push:** if the packet says `pusher: human`, run the `git push origin` command Lead prints. When you say the commit is already on the remote, Lead writes the pushed line on the git response.
- Say **okay** to accept the contract on the Lead packet. **Human lock** is a screen label or a new branch. Packet finished is **done**. Uuid finished is **close**. Use the bold names in `glossary.md`. A word that is not a row is not a name.
- A new uuid is a new Lead session.

## Lock vs done vs close (in the packet)

| Word | You mean | Write in the packet |
| --- | --- | --- |
| **lock** | A screen label, or a new branch | `Human lock:` + screen label and prototype path, or `new branch` (not route `:id`) |
| **done** | This execution/response finished | Persona: `blocked: none` |
| **sealed** | Lead filed a packet; not yet run | Lead packet exists. **okay** accepts it |
| **clean** | Done, and still the sealed packet | Lead reads the response file and launches the next subagent |
| **hold** | Needs you | `outcome: hold` plus the stop lines. You decide in the Lead session |
| **close** | This uuid is closed | Say `close uuid` in the Lead session. Lead records `Human close: <uuid>` and launches Technical Writer, then Librarian, then Git. Git commits the packets and pushes them to the repo |

Lead saying “lock” for “session finished” → read as **done**. The contract is accepted by **okay**. **Human lock** is a screen label or a new branch.

## When to use the stop block **in the packet**

Require this of **every** execution packet and of **every** response you accept. The shape is `docs/persona/templates/stop-block.md`.

**You treat as not done:** a hold missing `blocked`, `about`, `comments`, `questions`, `recommendation`, `suggest_next`, or `paste`.

A clean crew does not ask you who runs next, and it does not ask you to paste the response.

**A draft of the crew:** a Collaborator session may draft it. Lead seals it. Collaborator does not launch anyone.

## You do not

- Open a Developer, UI, or Git session to carry the prompt yourself.
- Paste a response into the Lead session.
- Tell Lead the response is done.
- Answer whether a response file ends `blocked: none`. Lead reads the file. A missing line means Lead launches that persona again.
- Treat `recommendation` as approved.
- Treat `blocked: none` as a lock or a close.
- Lock or close before your regression.
- Open the subagent view to press run approval.
- Ask Lead to implement, commit, or lock a screen.
- Put Auditor on the crew.
- Add a persona who is not on the crew.
- Store execution packets in `docs/persona/`. Do not delete `docs/execution/` when you refresh personas. Git commits the files the Git packet names.

## When to start Auditor

After you close a uuid, when a hold said the packet does not fit the persona, or when the run felt expensive. Name **Auditor**. The harness reads generic + `packet-persona-auditor.md` + one audit request. The stub is installed at `docs/persona/templates/packet-audit-request.md`. A stash is not a lock until you promote it.

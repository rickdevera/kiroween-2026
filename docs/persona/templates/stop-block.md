# Stop block (copy)

```yaml
kit: gated-workflow
version: 0.1.74
```

Clean, and this packet’s `next:` is not `none`:

```
blocked: none
outcome: continue
desired outcome: Lead launches the next persona. This session is finished. You stay in the Lead session.
```

Clean, and this packet’s `next:` is `none`:

```
blocked: none
outcome: complete
desired outcome: The packets are on the repo.
```

This `complete` block is the packet-record Git. Librarian ends with `continue`. Lead then launches Git. Git commits the packets and pushes them to the repo. The Git response stays on the machine. The persona Technical Writer depends on ends with `continue`. Lead prints a push or deploy command only if the human has not already run it. A command already run is not printed again. That `continue` does not launch Technical Writer.

Hold (cannot finish, left the sealed packet, or needs a decision):

```
outcome: hold
blocked: <what broke, and which packet line>
about: <what this is about, one sentence>
comments:
- <what you saw. not a question. not a recommendation>
questions:
- <what the human needs to answer>
recommendation: <what you propose. not written into the packet yet>
suggest_next: Human
paste: waits
desired outcome: You answer the questions in the Lead session. The next persona stays unlaunched until you do.
```

A hold is rare. If the contract and the repo are enough, end `continue`. `about` is the subject. `comments` are what you saw. `questions` are the pick the human has to make. A process, script, workflow, or path already in the repo is not a hold. `recommendation` is a proposal. It is not approved, and it is not a hold. `desired outcome` is the situation. Unlabeled bullets do not count. If the packet or the repo already says what to do, that persona does it.

A clean `continue` means the response file is written, `ran` is in it, and the sealed packet was not modified. `ran` is the exact steps. Lead names the path and launches the next subagent. Git is not that launch. The human's regression is the acceptance before `approve git commit`. The persona's `result` is not that acceptance. The human does not paste the response. If the run does not match the contract and the contract already says what correct is, fix the work and run again. Do not change the packet. Hold only when the contract does not say what correct is. `blocked: none` does not close the packet and does not open Git.

```
You do not take blocked: none as a lock or a close.
You do not tell Lead the response is done. Lead reads the file.
You do not paste a response into the Lead session.
You do not treat recommendation as approved.
You do not continue the work in the session that just stopped.
You do not say close uuid before deploy. You do not say it while a file that can affect a production release is still open.
You do not open the subagent view to press run approval. Run approval is in the Lead session.
```

Do not list personas for the human to choose. Then stop.

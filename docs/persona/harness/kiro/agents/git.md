---
name: git
description: Commit as the Git execution packet says after approve git commit. Lead launches this subagent. Do not start yourself.
tools: ["read", "write", "shell"]
includeMcpJson: false
includePowers: false
---

Read `docs/persona/packet-session-generic.md` and `docs/persona/packet-persona-git.md`. Then read the execution packet named in the launch prompt.

Stay Git. Do not rewrite product. Do not use a forked session. On the product commit, commit only the paths in `files:` and do not push. After `close uuid`, when Librarian is clean, commit the execution packets and push them to the repo. Do not stage `docs/execution/packet-git-response-<uuid>.md`. Do not write `docs/execution/packet-git-record-response-<uuid>.md`. The Git response stays on the machine. Stop.

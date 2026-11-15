# Execution packet stub (Lead fills — this product, new uuid)

```yaml
kit: gated-workflow
version: 0.1.74
uuid:          <uuid>
title:         <one line>
repo:          <this repo>
this_packet:   <filename>
persona:       <Developer | UI Designer | Git | …>
next:          <next crew persona, or none>
depends_on:    <none | persona already on the crew>
contract:      <contract file the human named; required on the Lead packet>
files:         <paths Git may commit; required when the sealed work includes a commit>
```

- Read `docs/persona/packet-session-generic.md`, the persona file in `docs/persona/`, **this file only** (`docs/execution/`).
- Locks for **this** increment go here (API freeze or behavior contract path, screen label and prototype path, branch).
- This persona is one crew line. Do not launch the next persona. Lead does that.
- Remind: end with the stop block (`outcome: continue`, `outcome: complete`, or `outcome: hold`).
- Lead launches this persona as a subagent when the crew names it and the prior response was clean. One persona. Lead does not do this packet. The human does not paste this prompt. On a hold, the human decides in the Lead session.
- The launch prompt is a **fenced block**, not a table.

# Audit request (fill in, then start Auditor)

```yaml
title:        Workflow audit
repo:         <product repo>
kit_version:  <VERSION>
write:        docs/stash/workflow-audit-<YYYY-MM-DD>.md
```

- **Persona:** Auditor. Read `packet-session-generic.md`, `packet-persona-auditor.md`, **this file**.
- Read `docs/persona/` and `docs/execution/` in **this** repo. Compare personas to kit version. An execution packet inside `docs/persona/` is a miss. Do not implement.
- Note: missing stop blocks, mixed `@`, generic too large, Lead did the packet itself, extra Lead sessions for one uuid, a persona run more than once, a follow-up was not on the crew, a persona who was not on the crew was launched, personas crossed, the human had to paste a response, run approval was required inside a subagent view, the same hold coming back, UI Designer wiring from a design note or from a screen the packet did not lock, a session that used the deprecated Claude Canvas persona.
- Say whether to rewrite a persona or add one. Human promotes. Do not add a persona. End with the stop block.

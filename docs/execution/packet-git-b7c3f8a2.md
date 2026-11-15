<!--
Copyright (c) 2025 Richard Devera. All rights reserved.
This file is part of kiroween-2026, a proprietary software product.
Unauthorized copying, distribution, or modification is strictly prohibited.
-->

# Git packet

```yaml
kit: gated-workflow
version: 0.1.74
uuid: b7c3f8a2-5e14-4d87-b021-9c6a40d1e835
title: NORAD Zombie Defense — Phase 2 origin mapper
persona: Git
branch: main
commit: git
pusher: human
next: Technical Writer
depends_on: Developer
```

## Files to commit

From `package.comments.files` in `docs/execution/packet-developer-response-b7c3f8a2.md`.

Expected paths (verify against response):
- `src/server/types.ts` (updated with Origin type)
- `src/server/mapper/mapper.ts`
- `scripts/build-dataset.ts`
- `data/origins.json.example`
- `tests/server/mapper/mapper.test.ts`
- `docs/execution/packet-developer-response-b7c3f8a2.md`
- `package.json` (updated with build:dataset script)
- `.gitignore` (updated with data/origins.json)

## Commit message

```
feat: Phase 2 origin mapper — dataset build script, mapper, PBT
```

## Human steps

```yaml
regression: open docs/execution/packet-developer-response-b7c3f8a2.md and compare ran to the contract
push: git push origin main
ci: none
deploy: none
skip: none
then: after those commands, say close uuid in this session. Lead does not say it.
```

## Response file

Write `docs/execution/packet-git-response-b7c3f8a2.md` with sha, branch, pushed: no, and files committed.

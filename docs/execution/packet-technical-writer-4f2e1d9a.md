<!--
Copyright (c) 2025 Richard Devera. All rights reserved.
This file is part of kiroween-2026, a proprietary software product.
Unauthorized copying, distribution, or modification is strictly prohibited.
-->

# Execution packet — Technical Writer

```yaml
kit: gated-workflow
version: 0.1.74
uuid: 4f2e1d9a-7c83-4b56-ae91-0d5f68c3e720
title: README install and run instructions
repo: kiroween-2026
this_packet: docs/execution/packet-technical-writer-4f2e1d9a.md
persona: Technical Writer
next: Librarian
depends_on: Git
docs:
  - README.md
```

## Task

Fill the `README.md` stub produced by Developer with:

- **Install** — prerequisites and install steps for the chosen stack.
- **Run (local, with Pi-hole)** — environment variables needed, how to point at a Pi-hole v6 instance.
- **Run (demo mode)** — how to start the app without a Pi-hole.
- **License** — one line referencing the LICENSE file.

Do not invent behaviors the contract does not name. Do not write application code.

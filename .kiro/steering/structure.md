<!--
Copyright (c) 2025 Richard Devera. All rights reserved.
This file is part of kiroween-2026, a proprietary software product.
Unauthorized copying, distribution, or modification is strictly prohibited.
-->

---
inclusion: always
---

# Structure Steering — ZWACS

## Folder layout

```
kiroween-2026/
├── src/
│   ├── server/            # Node backend
│   │   ├── pihole/        # Pi-hole v6 client (auth, poll, classify)
│   │   ├── demo/          # Replay source, bundled dataset, synthetic fallback
│   │   ├── normalizer/    # Query normalizer (lowercase, registrable domain)
│   │   ├── mapper/        # Origin mapper (Phase 2+)
│   │   ├── stream/        # SSE / event stream to browser
│   │   └── index.ts       # Backend entry point
│   └── client/            # Vite browser app
│       ├── board/         # Canvas map + game loop
│       ├── status/        # Status engine + Threat Level
│       ├── insights/      # Insight panel
│       ├── settings/      # Settings component
│       └── main.ts        # Browser entry point
├── tests/                 # Test files mirror src/ layout
│   ├── server/
│   │   ├── pihole/
│   │   ├── demo/
│   │   └── normalizer/
│   └── client/
├── data/                  # Static datasets (tracker-ownership, basemap TopoJSON)
├── .kiro/                 # Kiro steering, agents, hooks
│   ├── specs/zwacs/       # Requirements, design, tasks
│   ├── steering/
│   ├── agents/
│   └── hooks/
├── docs/
│   ├── execution/         # Sealed packets and response files
│   └── persona/           # Persona kit
├── package.json
├── tsconfig.json
├── vite.config.ts
├── eslint.config.js
├── .prettierrc
├── .env.example
├── LICENSE
└── README.md
```

## File naming conventions

- TypeScript source: `camelCase.ts` for modules, `PascalCase.ts` for classes.
- Test files: `<module>.test.ts` placed in the matching `tests/` subdirectory.
- Data files: `kebab-case.json`.
- Steering and docs: `kebab-case.md`.
- Do not use `.js` files in `src/`; TypeScript only.

## Import conventions

- Use relative paths for intra-package imports.
- No barrel `index.ts` files unless the directory exports a stable public API.
- Backend and client code MUST NOT import from each other's directories.

## Copyright headers

Every new `.ts`, `.tsx`, `.js`, `.css`, `.scss`, `.yaml`, and `.yml` file starts with the project copyright header as required by the copyright-headers steering rule.

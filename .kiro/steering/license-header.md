---
inclusion: always
---


# License header (this workspace)

This workspace is open source under the MIT License (see `LICENSE`).
This file overrides the global `copyright-header.md` for this workspace. Do not
use the global header text. This project is not proprietary.

Every new source file starts with this header, as the first content:

/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */

- Use the comment style that fits the file type (`/** */` for ts/js,
  `<!-- -->` for markdown and html, `#` for yaml).
- Do not write "proprietary", "all rights reserved", or "unauthorized copying
  is prohibited" anywhere in this project.
- Do not add headers to `package.json`, `package-lock.json`, `LICENSE`,
  dot files, generated files or third-party files.
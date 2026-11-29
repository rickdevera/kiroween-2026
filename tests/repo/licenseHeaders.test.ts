/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, it, expect } from "vitest";

const ROOT = join(import.meta.dirname, "..", "..");

/** Banned phrases, built from parts so this file does not match itself. */
const BANNED: RegExp[] = [
  new RegExp(["propri", "etary"].join(""), "i"),
  new RegExp(["all rights", " reserved"].join(""), "i"),
  new RegExp(["unauthorized", " copying"].join(""), "i"),
];

const SCAN_DIRS = ["src", "tests", "scripts", ".kiro/steering", ".kiro/specs"];
const ROOT_FILES = [
  "README.md",
  "CHANGELOG.md",
  "MANPAGES.md",
  "eslint.config.js",
  "vite.config.ts",
  "vitest.config.ts",
];
const SKIP_DIRS = new Set(["node_modules", "dist"]);
const SKIP_FILES = new Set([".kiro/steering/license-header.md"]);

function toPosix(p: string): string {
  return p.split(sep).join("/");
}

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      walk(full, out);
    } else {
      out.push(toPosix(relative(ROOT, full)));
    }
  }
}

function filesToScan(): string[] {
  const out: string[] = [];
  for (const dir of SCAN_DIRS) walk(join(ROOT, dir), out);
  for (const name of readdirSync(join(ROOT, "docs"))) {
    if (name.endsWith(".md") && statSync(join(ROOT, "docs", name)).isFile()) {
      out.push(`docs/${name}`);
    }
  }
  out.push(...ROOT_FILES);
  return out.filter((p) => !p.endsWith(".txt") && !SKIP_FILES.has(p));
}

describe("license headers", () => {
  it("no scanned file carries the old closed-license wording", () => {
    const files = filesToScan();
    expect(files.length).toBeGreaterThan(0);
    const offenders = files.filter((p) => {
      const text = readFileSync(join(ROOT, p), "utf8");
      return BANNED.some((re) => re.test(text));
    });
    expect(offenders).toEqual([]);
  });

  it("LICENSE holds the MIT text and the 2026 copyright line", () => {
    const text = readFileSync(join(ROOT, "LICENSE"), "utf8");
    expect(text).toContain("Permission is hereby granted, free of charge");
    expect(text).toContain('THE SOFTWARE IS PROVIDED "AS IS"');
    expect(text.split(/\r?\n/)).toContain("Copyright (c) 2026 Richard Devera");
  });
});

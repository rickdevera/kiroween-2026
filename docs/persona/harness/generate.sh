#!/usr/bin/env bash
# Write Cursor, Claude Code, and Kiro harness files from this kit's templates.
# Does not touch docs/execution/. Does not copy persona packets.
# Default: write a dest file only when it is missing.
# -k / -f: replace a dest file that differs (or, with -f, even when it matches).
# -u: replace a dest file when its contents differ.
# -n: print the actions and write nothing.
# --cursor, --claude, --kiro: install that platform. With none of those flags,
# install all three. When any is present, install only the named platforms.
# Omit DEST_REPO to write into the current directory. A path still selects
# that directory.
set -euo pipefail

usage() {
  cat <<EOF
Usage:
  $(basename "$0") [-n] [-k] [-u] [-f] [--cursor] [--claude] [--kiro] [DEST_REPO]

Generate Cursor, Claude Code, and Kiro harness files into DEST_REPO from the
templates next to this script. Persona packets stay in docs/persona/.
Omit DEST_REPO, or pass . or ./, to use the current directory. A path still
selects that directory.
Writes CLAUDE.md, .claude/, .cursor/rules, .cursor/commands, .kiro/steering,
.kiro/agents, and .kiro/hooks.

  --cursor  Install Cursor.
  --claude  Install Claude.
  --kiro    Install Kiro.
            With none of those flags, install all three. When any of them
            is present, install only the named platforms.
  -n    Dry run. Print each action. Write nothing.
  -k    Replace a generated file that differs from this kit.
  -u    Replace a generated file whose contents differ.
  -f    Replace every generated file, including files that already match.
EOF
}

HARNESS="$(cd "$(dirname "$0")" && pwd)"
DRY_RUN=0
KIT=0
UPDATE=0
FORCE=0
INSTALL_CURSOR=0
INSTALL_CLAUDE=0
INSTALL_KIRO=0
PLATFORM=0
DEST=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    -h|--help)
      usage
      exit 0
      ;;
    -n)
      DRY_RUN=1
      shift
      ;;
    -k)
      KIT=1
      shift
      ;;
    -u)
      UPDATE=1
      shift
      ;;
    -f)
      FORCE=1
      shift
      ;;
    --cursor)
      INSTALL_CURSOR=1
      PLATFORM=1
      shift
      ;;
    --claude)
      INSTALL_CLAUDE=1
      PLATFORM=1
      shift
      ;;
    --kiro)
      INSTALL_KIRO=1
      PLATFORM=1
      shift
      ;;
    -*)
      echo "error: unknown option: $1" >&2
      usage >&2
      exit 1
      ;;
    *)
      if [[ -n "$DEST" ]]; then
        echo "error: too many arguments (only one DEST_REPO)" >&2
        exit 1
      fi
      DEST="$1"
      shift
      ;;
  esac
done

if [[ -z "$DEST" ]]; then
  DEST="."
  echo "no DEST_REPO given; using current directory (./)"
fi
if [[ ! -d "$DEST" ]]; then
  echo "error: destination is not a directory: $DEST" >&2
  exit 1
fi

DEST_ABS="$(cd "$DEST" && pwd)"

if [[ "$PLATFORM" -eq 0 ]]; then
  INSTALL_CURSOR=1
  INSTALL_CLAUDE=1
  INSTALL_KIRO=1
fi

say() {
  if [[ "$DRY_RUN" -eq 1 ]]; then
    printf 'dry-run: %s\n' "$1"
  else
    printf '%s\n' "$1"
  fi
}

place() {
  local src="$1"
  local dest="$2"
  local label="$3"
  if [[ "$DRY_RUN" -eq 1 ]]; then
    printf 'dry-run: %s\n' "$label"
    return 0
  fi
  mkdir -p "$(dirname "$dest")"
  cp "$src" "$dest"
  if [[ "$dest" == *.sh ]]; then
    chmod +x "$dest"
  fi
  printf '%s\n' "$label"
}

generated=0
unchanged=0
skipped=0
replaced=0

while IFS='|' read -r rel dest_rel; do
  [[ -z "$rel" || "$rel" == \#* ]] && continue
  case "$rel" in
    cursor/*) [[ "$INSTALL_CURSOR" -eq 1 ]] || continue ;;
    claude/*) [[ "$INSTALL_CLAUDE" -eq 1 ]] || continue ;;
    kiro/*) [[ "$INSTALL_KIRO" -eq 1 ]] || continue ;;
  esac
  src="$HARNESS/$rel"
  dest="$DEST_ABS/$dest_rel"
  if [[ ! -f "$src" ]]; then
    echo "error: harness template missing: $rel" >&2
    exit 1
  fi
  if [[ -e "$dest" ]]; then
    if [[ "$FORCE" -eq 1 ]]; then
      place "$src" "$dest" "harness replaced: $dest_rel"
      replaced=$((replaced + 1))
      continue
    fi
    if cmp -s "$src" "$dest"; then
      unchanged=$((unchanged + 1))
      continue
    fi
    if [[ "$KIT" -eq 1 || "$UPDATE" -eq 1 ]]; then
      place "$src" "$dest" "harness updated: $dest_rel"
      replaced=$((replaced + 1))
      continue
    fi
    say "harness skip (exists): $dest_rel"
    skipped=$((skipped + 1))
    continue
  fi
  place "$src" "$dest" "harness copied: $dest_rel"
  generated=$((generated + 1))
done <<'MAP'
claude/CLAUDE.md|CLAUDE.md
claude/commands/lead.md|.claude/commands/lead.md
claude/settings.json|.claude/settings.json
claude/hooks/phrase-gate.sh|.claude/hooks/phrase-gate.sh
claude/hooks/commit-gate.sh|.claude/hooks/commit-gate.sh
claude/agents/developer.md|.claude/agents/developer.md
claude/agents/ui-designer.md|.claude/agents/ui-designer.md
claude/agents/git.md|.claude/agents/git.md
claude/agents/technical-writer.md|.claude/agents/technical-writer.md
claude/agents/librarian.md|.claude/agents/librarian.md
claude/agents/research.md|.claude/agents/research.md
cursor/gated-workflow.mdc|.cursor/rules/gated-workflow.mdc
cursor/lead.md|.cursor/commands/lead.md
kiro/steering/gated-workflow.md|.kiro/steering/gated-workflow.md
kiro/steering/lead.md|.kiro/steering/lead.md
kiro/agents/developer.md|.kiro/agents/developer.md
kiro/agents/ui-designer.md|.kiro/agents/ui-designer.md
kiro/agents/git.md|.kiro/agents/git.md
kiro/agents/technical-writer.md|.kiro/agents/technical-writer.md
kiro/agents/librarian.md|.kiro/agents/librarian.md
kiro/agents/research.md|.kiro/agents/research.md
kiro/hooks/phrase-gate.json|.kiro/hooks/phrase-gate.json
kiro/hooks/phrase-gate.sh|.kiro/hooks/phrase-gate.sh
kiro/hooks/commit-gate.json|.kiro/hooks/commit-gate.json
kiro/hooks/commit-gate.sh|.kiro/hooks/commit-gate.sh
MAP

echo "Harness: copied $generated, replaced $replaced, unchanged $unchanged, skipped $skipped -> $DEST_ABS"

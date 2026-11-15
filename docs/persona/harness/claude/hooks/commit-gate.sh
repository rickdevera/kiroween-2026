#!/usr/bin/env bash
# Block a real git commit unless the human typed approve git commit as their own line.
# Spend that gate only after the commit command succeeds.
# A command that merely contains the words does not spend the gate or block.
set -euo pipefail
ROOT="${CLAUDE_PROJECT_DIR:-.}"
GATE="$ROOT/.claude/gates/approve-git-commit"

input="$(cat || true)"

if ! command -v python3 >/dev/null 2>&1; then
  echo "blocked: commit gate cannot read the command" >&2
  exit 2
fi

action="$(printf '%s' "$input" | python3 -c '
import json, shlex, sys
raw = sys.stdin.read()
try:
    data = json.loads(raw)
except Exception:
    data = {}
event = data.get("hook_event_name") or ""
ti = data.get("tool_input") or data.get("input") or {}
command = ti.get("command") if isinstance(ti, dict) else ""
if not isinstance(command, str):
    command = ""

def split_segments(text):
    segs = []
    buf = []
    quote = None
    i = 0
    while i < len(text):
        c = text[i]
        if quote:
            buf.append(c)
            if c == quote and text[i - 1] != "\\":
                quote = None
            i += 1
            continue
        if c in ("\x27", "\x22"):
            quote = c
            buf.append(c)
            i += 1
            continue
        if c in ("\n", ";"):
            segs.append("".join(buf))
            buf = []
            i += 1
            continue
        if text.startswith("&&", i) or text.startswith("||", i):
            segs.append("".join(buf))
            buf = []
            i += 2
            continue
        if c == "|":
            segs.append("".join(buf))
            buf = []
            i += 1
            continue
        buf.append(c)
        i += 1
    segs.append("".join(buf))
    return segs

OPTS = {"-C", "-c", "--git-dir", "--work-tree", "--namespace"}

def segment_invokes(argv):
    i = 0
    while i < len(argv) and "=" in argv[i] and not argv[i].startswith("-"):
        i += 1
    while i < len(argv) and argv[i] in ("sudo", "command", "env", "nice", "nohup"):
        word = argv[i]
        i += 1
        if word == "sudo":
            while i < len(argv) and argv[i].startswith("-"):
                i += 1
        if word == "env":
            while i < len(argv) and "=" in argv[i] and not argv[i].startswith("-"):
                i += 1
    if i >= len(argv):
        return False
    if argv[i].rsplit("/", 1)[-1] != "git":
        return False
    j = i + 1
    while j < len(argv):
        t = argv[j]
        if t == "commit":
            return True
        if t in OPTS:
            j += 2
            continue
        if t.startswith("--git-dir=") or t.startswith("--work-tree=") or t.startswith("--namespace="):
            j += 1
            continue
        if t.startswith("-"):
            j += 1
            continue
        return False
    return False

invokes = False
for seg in split_segments(command):
    if not seg.strip():
        continue
    try:
        argv = shlex.split(seg, posix=True)
    except ValueError:
        invokes = True
        break
    if segment_invokes(argv):
        invokes = True
        break

if not invokes:
    print("ignore")
elif event == "PostToolUse":
    print("spend")
else:
    print("check")
')"

case "$action" in
  check)
    if [[ ! -f "$GATE" ]]; then
      echo "blocked: git commit waits for the human to type approve git commit as their own line in the Lead session" >&2
      exit 2
    fi
    ;;
  spend)
    rm -f "$GATE"
    ;;
esac

exit 0

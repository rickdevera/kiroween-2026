#!/usr/bin/env bash
# Block a real git commit unless the human typed approve git commit as their own line.
# Spend that gate only after the commit command succeeds.
# A command that merely contains the words does not spend the gate or block.
# Match the shell tool. Read the command from tool_input on stdin.
set -euo pipefail

input="$(cat || true)"

if ! command -v python3 >/dev/null 2>&1; then
  echo "blocked: commit gate cannot read the command" >&2
  exit 2
fi

parsed="$(printf '%s' "$input" | python3 -c '
import json, shlex, sys
raw = sys.stdin.read()
try:
    data = json.loads(raw)
except Exception:
    data = {}
if not isinstance(data, dict):
    data = {}

cwd = data.get("cwd") or ""
if not isinstance(cwd, str):
    cwd = ""
event = data.get("hook_event_name") or ""
if not isinstance(event, str):
    event = ""
tool_name = data.get("tool_name") or ""
if not isinstance(tool_name, str):
    tool_name = ""
ti = data.get("tool_input") or data.get("input") or {}
command = ti.get("command") if isinstance(ti, dict) else ""
if not isinstance(command, str):
    command = ""

SHELL = {
    "execute_bash",
    "execute_pwsh",
    "execute_cmd",
    "shell",
    "control_bash_process",
    "control_pwsh_process",
    "get_process_output",
    "list_processes",
}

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

def pieces_ignoring_quotes(text):
    segs = []
    buf = []
    i = 0
    while i < len(text):
        if text.startswith("&&", i) or text.startswith("||", i):
            segs.append("".join(buf))
            buf = []
            i += 2
            continue
        c = text[i]
        if c in ("\n", ";", "|"):
            segs.append("".join(buf))
            buf = []
            i += 1
            continue
        buf.append(c)
        i += 1
    segs.append("".join(buf))
    return segs

def argv_for_piece(piece):
    try:
        return shlex.split(piece, posix=True)
    except ValueError:
        chars = []
        for ch in piece:
            if ch not in ("\x27", "\x22"):
                chars.append(ch)
        return "".join(chars).split()

def broken_quote_invokes(seg):
    for piece in pieces_ignoring_quotes(seg):
        if not piece.strip():
            continue
        if segment_invokes(argv_for_piece(piece)):
            return True
    return False

def finish(action):
    print(cwd)
    print(action)
    raise SystemExit(0)

if tool_name and tool_name not in SHELL:
    finish("ignore")

invokes = False
for seg in split_segments(command):
    if not seg.strip():
        continue
    try:
        argv = shlex.split(seg, posix=True)
    except ValueError:
        if broken_quote_invokes(seg):
            invokes = True
            break
        continue
    if segment_invokes(argv):
        invokes = True
        break

if not invokes:
    finish("ignore")
if event.lower() == "posttooluse":
    resp = data.get("tool_response")
    if isinstance(resp, dict) and resp.get("success") is False:
        finish("ignore")
    finish("spend")
finish("check")
')"

root="."
action=""
line_no=0
while IFS= read -r line; do
  line_no=$((line_no + 1))
  if [[ "$line_no" -eq 1 ]]; then
    if [[ -n "$line" && -d "$line" ]]; then
      root="$line"
    fi
    continue
  fi
  if [[ "$line_no" -eq 2 ]]; then
    action="$line"
  fi
done <<< "$parsed"

gate="$root/.kiro/gates/approve-git-commit"

case "$action" in
  check)
    if [[ ! -f "$gate" ]]; then
      echo "blocked: git commit waits for the human to type approve git commit as their own line in the Lead session" >&2
      exit 2
    fi
    ;;
  spend)
    rm -f "$gate"
    ;;
  ignore)
    ;;
  *)
    echo "blocked: commit gate cannot read the command" >&2
    exit 2
    ;;
esac

exit 0

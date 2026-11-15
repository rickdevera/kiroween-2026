#!/usr/bin/env bash
# Write a phrase marker only when the human typed that phrase as their own line.
# A subagent report, a task notice, and a shell transcript are not the human.
set -euo pipefail
ROOT="${CLAUDE_PROJECT_DIR:-.}"
GATE_DIR="$ROOT/.claude/gates"
mkdir -p "$GATE_DIR"

input="$(cat || true)"

if ! command -v python3 >/dev/null 2>&1; then
  exit 0
fi

gates="$(printf '%s' "$input" | python3 -c '
import json, sys
raw = sys.stdin.read()
try:
    data = json.loads(raw)
except Exception:
    prompt = raw
else:
    prompt = data.get("prompt") or data.get("user_prompt") or ""

text = prompt.replace("\r\n", "\n").replace("\r", "\n")
stripped = text.lstrip()
if stripped.startswith((
    "<agent-message",
    "<task-notification",
    "<bash-input",
    "<bash-stdout",
    "<bash-stderr",
    "<local-command-",
    "<command-message",
    "<command-name",
    "<command-args",
    "<system-reminder",
    "Another Claude session sent a message:",
)):
    raise SystemExit(0)
if "<agent-message" in text or "<task-notification" in text:
    raise SystemExit(0)

phrases = {
    "approve git commit": "approve-git-commit",
    "approve dispatch": "approve-dispatch",
    "close uuid": "close-uuid",
}
seen = []
for line in text.split("\n"):
    name = phrases.get(line.strip())
    if name and name not in seen:
        seen.append(name)
        print(name)
')"

while IFS= read -r name; do
  [[ -z "$name" ]] && continue
  printf '1\n' > "$GATE_DIR/$name"
done <<< "$gates"

exit 0

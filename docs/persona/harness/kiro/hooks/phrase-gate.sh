#!/usr/bin/env bash
# Write a phrase marker only when the human typed that phrase as their own line.
# A subagent report, a task notice, and a shell transcript are not the human.
# Kiro puts the prompt in USER_PROMPT and session JSON on stdin. Exit 0.
# This hook does not block ordinary prompts.
set -uo pipefail

input="$(cat || true)"

if ! command -v python3 >/dev/null 2>&1; then
  exit 0
fi

parsed="$(
  USER_PROMPT="${USER_PROMPT:-}" python3 -c '
import json, os, sys
raw = sys.stdin.read()
prompt = os.environ.get("USER_PROMPT") or ""
cwd = ""
data = None
if raw.strip():
    try:
        data = json.loads(raw)
    except Exception:
        data = None
        if not prompt:
            prompt = raw
if isinstance(data, dict):
    got = data.get("cwd") or ""
    if isinstance(got, str):
        cwd = got
    if not prompt:
        got = data.get("prompt") or data.get("user_prompt") or ""
        if isinstance(got, str):
            prompt = got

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
print(cwd)
for name in seen:
    print(name)
' <<< "$input" || true
)"

root="."
first=1
while IFS= read -r line; do
  if [[ "$first" -eq 1 ]]; then
    first=0
    if [[ -n "$line" && -d "$line" ]]; then
      root="$line"
    fi
    continue
  fi
  [[ -z "$line" ]] && continue
  mkdir -p "$root/.kiro/gates" || exit 0
  printf '1\n' > "$root/.kiro/gates/$line" || exit 0
done <<< "$parsed"

exit 0

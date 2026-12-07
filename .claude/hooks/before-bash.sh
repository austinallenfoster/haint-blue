#!/bin/bash
# Before a shell command (Claude Code's PreToolUse hook): exit 2 blocks it, and what this
# prints to stderr goes back to Claude.
# - No Co-Authored-By or Claude-Session lines in commits (Austin's rule; CI rejects them too).
# - No push while a CI run is in progress on the branch (a push cancels the run).
cmd=$(python3 -I -c 'import json,sys; print(json.load(sys.stdin).get("tool_input",{}).get("command",""))' 2>/dev/null) || exit 0
if grep -q 'git commit' <<<"$cmd" && grep -qiE 'Co-Authored-By|Claude-Session' <<<"$cmd"; then
  echo "Blocked: no Co-Authored-By or Claude-Session lines in Haint Blue's commits. Drop them and commit again." >&2
  exit 2
fi
if grep -qE '(^|[;&|[:space:]])git( -C [^ ]+)? push' <<<"$cmd"; then
  cd "${CLAUDE_PROJECT_DIR:-.}" 2>/dev/null || exit 0
  branch=$(git rev-parse --abbrev-ref HEAD 2>/dev/null) || exit 0
  running=$(timeout 20 gh run list -R austinallenfoster/haint-blue --branch "$branch" -L 5 \
            --json status,name -q '.[] | select(.status != "completed") | .name' 2>/dev/null) || exit 0
  if [[ -n $running ]]; then
    echo "Blocked: CI is still running on $branch ($(tr '\n' ',' <<<"$running" | sed 's/,$//')). A push cancels it: wait until it finishes." >&2
    exit 2
  fi
fi
exit 0

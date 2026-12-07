#!/bin/bash
# After a file edit (Claude Code's PostToolUse hook): the edited file must still parse.
# Exit 2 sends what this prints back to Claude; it never undoes the edit.
f=$(python3 -I -c 'import json,sys; i=json.load(sys.stdin).get("tool_input",{}); print(i.get("file_path",""))' 2>/dev/null) || exit 0
[[ -f $f ]] || exit 0
first=$(head -c 200 "$f" | head -n 1)
out=""
case $f in
  *.sh) out=$(shellcheck -S warning -x "$f" 2>&1) ;;
  *.js) out=$(node --check "$f" 2>&1) ;;
  *.py) out=$(python3 -I -c 'import ast,sys; ast.parse(open(sys.argv[1]).read(), sys.argv[1])' "$f" 2>&1) ;;
  *.json) out=$(python3 -I -c 'import json,sys; json.load(open(sys.argv[1]))' "$f" 2>&1) ;;
  *)
    case $first in
      '#!'*bash*|'#!'*/sh*) out=$(shellcheck -S warning -x "$f" 2>&1) ;;
      '#!'*python3*) out=$(python3 -I -c 'import ast,sys; ast.parse(open(sys.argv[1]).read(), sys.argv[1])' "$f" 2>&1) ;;
    esac ;;
esac
if [[ $? -ne 0 || ( -n $out && $f == *.sh ) ]]; then
  echo "$f has a problem after this edit:" >&2
  echo "$out" | head -n 30 >&2
  exit 2
fi
exit 0

#!/bin/bash
# carrel-paper's locks (QA, 1.81.20), on a copy of the real script with stand-ins for sway, the
# warm tint (gammastep) and the panel:
#  * ⌘⌥E (carrel-paper toggle) holds a lock while it reads and sets the look. When its apply
#    started the tint, the tint kept that lock for the whole session, and every later press
#    waited 5 s and did nothing. With the tint off at the first press, a second press switches
#    the look at once.
#  * The toggle's apply and carrel-watch's, together, set sway's background once, not twice
#    (each set restarts sway's background program; reports #9-#11's journal had pairs).
#   bash tests/paper-lock-test.sh
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1
T=$(mktemp -d)
# (The stand-in tint gone before the next run starts: carrel-paper looks for any tint of the user's.)
cleanup() {
  pkill -KILL -f "$T/bin/gammastep" 2>/dev/null
  for _ in $(seq 20); do pgrep -f "$T/bin/gammastep" >/dev/null || break; sleep 0.1; done
  [[ -n ${panel:-} ]] && kill "$panel" 2>/dev/null; rm -rf "$T"
}
trap cleanup EXIT
fail=0
check() { if [[ $1 == ok ]]; then echo "ok    $2"; else echo "FAIL  $2"; fail=1; fi; }

mkdir -p "$T/bin" "$T/run"
# (Its tint is looked for by this run's stand-in: a killed one from an earlier run can linger as
# a zombie still named gammastep where nothing reaps orphans promptly, as in Claude's workspace.)
sed -e "s|^LOOK=.*|LOOK=$T/look|" -e "s|^PICTURES=.*|PICTURES=$T/none|" \
  -e "s|pgrep -u \"\$(id -u)\" -x gammastep|pgrep -f $T/bin/gammastep|" \
  package/usr/lib/carrel/bin/carrel-paper > "$T/carrel-paper"
grep -q "pgrep -f $T/bin/gammastep" "$T/carrel-paper" || { echo "FAIL  carrel-paper's tint check isn't where this test expects"; exit 1; }
chmod +x "$T/carrel-paper"
# sway: each call noted, a background set taking a moment (as sway's does), so two at once overlap.
cat > "$T/bin/swaymsg" <<EOF
#!/bin/bash
echo "\$*" >> "$T/sway.log"
[[ \$* == *"output * bg"* ]] && sleep 0.3
exit 0
EOF
# The tint: runs until stopped, as gammastep does, under its own name.
cat > "$T/bin/gammastep" <<'EOF'
#!/bin/bash
while :; do sleep 1; done
EOF
printf '#!/bin/sh\nexit 0\n' > "$T/bin/logger"
chmod +x "$T/bin/"*
# The panel: POST /api/look writes the look file, as the real one does.
port=$(python3 -I -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')
python3 -I - "$port" "$T/look" <<'PY' &
import http.server, json, sys
port, path = int(sys.argv[1]), sys.argv[2]
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
        open(path, "w").write(body.get("look", "paper") + "\n")
        self.send_response(200); self.end_headers(); self.wfile.write(b"{}")
    def log_message(self, *a): pass
http.server.HTTPServer(("127.0.0.1", port), H).serve_forever()
PY
panel=$!
for _ in $(seq 50); do (echo > "/dev/tcp/127.0.0.1/$port") 2>/dev/null && break; sleep 0.1; done
paper() { PATH="$T/bin:$PATH" XDG_RUNTIME_DIR=$T/run CARREL_PANEL_PORT=$port "$T/carrel-paper" "$@"; }

# Two presses, the tint off at the first (the apps showing: the logo has lifted).
echo paper > "$T/look"; touch "$T/run/carrel-shown"
paper toggle
look1=$(cat "$T/look")
start=$(date +%s.%N)
paper toggle
took=$(python3 -I -c "import sys; print(f'{float(sys.argv[2]) - float(sys.argv[1]):.1f}')" "$start" "$(date +%s.%N)")
look2=$(cat "$T/look")
pgrep -f "$T/bin/gammastep" >/dev/null && tint=on || tint=off
[[ $look1 == dark && $look2 == paper && $tint == on ]] && (( ${took%.*} < 2 )) && r=ok || r=fail
check $r "the tint started by the first press; the second press switches at once ($look1, then $look2 in $took s; tint $tint)"

# The toggle's apply and carrel-watch's at the same moment: one background set.
: > "$T/sway.log"; echo dark > "$T/look"; rm -f "$T/run/carrel-look-screen"   # (the screen not set yet)
paper apply & a=$!; paper apply & b=$!; wait "$a" "$b"
n=$(grep -c 'output \* bg' "$T/sway.log")
[[ $n == 1 ]] && r=ok || r=fail
check $r "two applies at once: sway's background set once ($n)"
# One gammastep, however many applies.
n=$(pgrep -fc "$T/bin/gammastep")
[[ $n == 1 ]] && r=ok || r=fail
check $r "one tint ($n)"
exit $fail

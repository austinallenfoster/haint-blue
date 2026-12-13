#!/bin/bash
# LibreOffice Writer with Haint Blue's settings, in a Debian 13 container (CI: writer-lab.yml):
# that Writer starts with haint-blue.xcd, the settings it locks really hold (read back through
# LibreOffice's own settings service), pictures of focus mode and the paper look, and, under
# sway with Haint Blue's own settings and carrel-writer: documents as tabs, and closing the last
# document giving a new empty one without the start screen.
#   tests/writer-lab.sh OUTDIR     (as root, in debian:trixie)
set -uo pipefail
OUT=${1:-writer-lab}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
SRC=$(cd "$(dirname "$0")/.." && pwd)
fails=0
ok()   { echo "ok    $*"; }
bad()  { echo "FAIL  $*"; fails=$((fails + 1)); }
export DEBIAN_FRONTEND=noninteractive
apt-get -qq update && apt-get -qq install -y --no-install-recommends libreoffice-writer libreoffice-gtk3 \
  libreoffice-style-colibre libreoffice-style-sifr hunspell-en-us python3 python3-uno xvfb xauth unzip \
  imagemagick fonts-dejavu-core fonts-liberation2 dbus-x11 procps sway grim python3-gi python3-gi-cairo gir1.2-gtk-3.0 xdotool \
  wlrctl gcc libc6-dev >/dev/null || { echo "apt failed"; exit 1; }
soffice --version | tee "$OUT/version.txt"
install -m 0644 "$SRC/package/usr/lib/libreoffice/share/registry/haint-blue.xcd" /usr/lib/libreoffice/share/registry/
mkdir -p /var/lib/carrel
id writer >/dev/null 2>&1 || useradd -m writer
H=/home/writer
PROFILE="file://$H/.config/carrel-writer"

settings() {   # look focus(on|off)
  echo "$1" > /var/lib/carrel/look; echo "$2" > /var/lib/carrel/focus
  su writer -c "HOME=$H python3 -I -c '
src = open(\"$SRC/package/usr/lib/carrel/bin/carrel-writer\").read()
m = {}; exec(compile(src, \"carrel-writer\", \"exec\"), m)
import os; os.makedirs(m[\"BACKUPS\"], exist_ok=True)
m[\"write_settings\"](\"$1\", \"$2\" == \"on\")'"
}

Xvfb :99 -screen 0 1440x900x24 >/dev/null 2>&1 &
sleep 2
picture() {   # name [document]
  su writer -c "cd $H && ${GTK_THEME:+GTK_THEME=$GTK_THEME }DISPLAY=:99 SAL_USE_VCLPLUGIN=gtk3 GDK_BACKEND=x11 dbus-launch soffice -env:UserInstallation=$PROFILE --nologo --writer ${2:+'$2'}" >"$OUT/$1.log" 2>&1 &
  sleep 30
  DISPLAY=:99 import -window root "$OUT/$1.png" 2>/dev/null
  pkill -u writer -f soffice.bin; sleep 3; pkill -9 -u writer -f soffice.bin; sleep 1
  if pgrep -u writer soffice.bin >/dev/null; then bad "$1: Writer didn't close"; fi
  if grep -qi "error\|exception" "$OUT/$1.log"; then echo "      (log: $(head -c 300 "$OUT/$1.log"))"; fi
}
settings paper on;  picture focus-paper
settings color off; picture regular-color
# Dark last: the settings read back below are the dark look's (LibreOffice's own dark appearance).
# Dark shows text pasted from Google Docs (black on every span) light: one line, explicitly black.
mkdir -p /tmp/pasted && cat > /tmp/pasted/pasted.html <<'HTML'
<html><body><p><span style="color:#000000;font-size:28pt;font-weight:bold">Pasted from Docs, in black</span></p></body></html>
HTML
soffice -env:UserInstallation=file:///tmp/pasted-profile --headless --infilter="HTML (StarWriter)" --convert-to odt --outdir /tmp/pasted /tmp/pasted/pasted.html >/dev/null 2>&1
chmod -R a+rX /tmp/pasted
settings dark off;  picture regular-dark /tmp/pasted/pasted.odt   # (its menus dark through LibreOffice's own dark mode, as on a Mac)
cp "$H/.config/carrel-writer/user/registrymodifications.xcu" "$OUT/" 2>/dev/null

# The effective settings, read through LibreOffice itself (a separate headless copy).
su writer -c "HOME=$H soffice -env:UserInstallation=$PROFILE --headless --invisible --norestore \
  --accept='socket,host=127.0.0.1,port=2002;urp;' >/dev/null 2>&1 &"
sleep 12
python3 - "$OUT" <<'PY' | tee "$OUT/settings.txt"
import sys, uno
from com.sun.star.beans import PropertyValue
ctx = uno.getComponentContext()
res = ctx.ServiceManager.createInstanceWithContext("com.sun.star.bridge.UnoUrlResolver", ctx)
remote = res.resolve("uno:socket,host=127.0.0.1,port=2002;urp;StarOffice.ComponentContext")
prov = remote.ServiceManager.createInstanceWithContext("com.sun.star.configuration.ConfigurationProvider", remote)
def get(path, prop):
    pv = PropertyValue(); pv.Name = "nodepath"; pv.Value = path
    try:
        node = prov.createInstanceWithArguments("com.sun.star.configuration.ConfigurationAccess", (pv,))
        return node.getPropertyValue(prop)
    except Exception as e:
        return f"ERROR {e.__class__.__name__}"
checks = [
  ("/org.openoffice.Office.Common/Security/Scripting", "MacroSecurityLevel", 3),
  ("/org.openoffice.Office.Common/Save/Document", "CreateBackup", True),
  ("/org.openoffice.Office.Recovery/AutoSave", "Enabled", True),
  ("/org.openoffice.Office.Recovery/AutoSave", "TimeIntervall", 2),
  ("/org.openoffice.Office.Recovery/AutoSave", "UserAutoSaveEnabled", True),
  ("/org.openoffice.Office.ExtensionManager/ExtensionSecurity", "DisableExtensionInstallation", True),
  ("/org.openoffice.Setup/Office/Factories/org.openoffice.Setup:Factory['com.sun.star.text.TextDocument']", "ooSetupFactoryDefaultFilter", "MS Word 2007 XML"),
  ("/org.openoffice.Office.Common/Misc", "ShowTipOfTheDay", False),
  ("/org.openoffice.Office.Common/Misc", "UseDocumentOOoLockFile", False),
  ("/org.openoffice.Office.Common/Misc", "SymbolStyle", ("colibre_dark", "sifr_dark", "colibre")),
  ("/org.openoffice.Office.Common/Appearance", "ApplicationAppearance", 2),
  ("/org.openoffice.Office.Common/Appearance", "UseOnlyWhiteDocBackground", False),
  ("/org.openoffice.Office.Common/Accessibility", "IsAutomaticFontColor", True),
  ("/org.openoffice.Office.Writer/Layout/Window", "HorizontalRuler", True),
  ("/org.openoffice.Office.Paths/Paths/org.openoffice.Office.Paths:NamedPath['Work']", "WritePath", "file:///home/writer/Writing"),
  ("/org.openoffice.Office.Paths/Paths/org.openoffice.Office.Paths:NamedPath['Backup']", "WritePath", "file:///home/writer/Writing/Backups"),
]
bad = 0
for path, prop, want in checks:
    got = get(path, prop)
    good = got in want if isinstance(want, tuple) else got == want
    bad += not good
    print(("ok    " if good else "FAIL  ") + f"{path.split('/')[-1]}/{prop} = {got!r}" + ("" if good else f" (wanted {want!r})"))
sys.exit(1 if bad else 0)
PY
[[ ${PIPESTATUS[0]} == 0 ]] && ok "Writer's settings hold" || bad "Some Writer settings don't hold (settings.txt)"
pkill -u writer -f soffice.bin
# The pictures show Writer (a window, not an empty screen).
for p in focus-paper regular-color regular-dark; do
  n=$(convert "$OUT/$p.png" -format '%k' info: 2>/dev/null || echo 0)
  if (( n > 50 )); then ok "$p: Writer drew a window ($n colors)"; else bad "$p: empty screen"; fi
done
# Dark means the page too, not only the menus (1.81.4 set the setting where Debian 13's
# LibreOffice no longer reads it; 1.81.5 missed that 26.x keeps the page white by default:
# dark bars, white page both times). The middle of the screen is page.
mean=$(convert "$OUT/regular-dark.png" -crop 200x200+620+350 -colorspace Gray -format '%[fx:int(100*mean)]' info: 2>/dev/null || echo 100)
if (( mean < 40 )); then ok "Dark: the page is dark ($mean% bright)"; else bad "Dark: the page isn't dark ($mean% bright)"; fi
mean=$(convert "$OUT/regular-color.png" -crop 200x200+620+350 -colorspace Gray -format '%[fx:int(100*mean)]' info: 2>/dev/null || echo 0)
if (( mean > 60 )); then ok "Color: the page is light ($mean% bright; the check can tell)"; else bad "Color: the page isn't light ($mean% bright)"; fi
# The black line at the top of the dark page shows light (QA: near-invisible without it). Light
# pixels across the line's band, per thousand; the empty page under it has none.
lit=$(convert "$OUT/regular-dark.png" -crop 760x150+300+220 -colorspace Gray -threshold 60% -format '%[fx:int(1000*mean)]' info: 2>/dev/null || echo 0)
under=$(convert "$OUT/regular-dark.png" -crop 200x200+620+450 -colorspace Gray -threshold 60% -format '%[fx:int(1000*mean)]' info: 2>/dev/null || echo 1000)
if (( lit >= 5 && under < 2 )); then ok "Dark: text set in black shows light ($lit per thousand lit in its line, $under below)"
else bad "Dark: text set in black doesn't show light ($lit per thousand lit in its line, $under below)"; fi
# The pictures stopped LibreOffice with SIGTERM: whatever it listed for recovery goes, so the
# next start opens documents, not the recovery window.
rm -rf "$H/.config/carrel-writer/user/backup"
sed -i '/oor:path="\/org.openoffice.Office.Recovery/d' "$H/.config/carrel-writer/user/registrymodifications.xcu"
# Documents as tabs, under sway with Haint Blue's own window settings and carrel-writer itself.
XR=/tmp/xdg-writer; mkdir -p "$XR"; chown writer "$XR"; chmod 700 "$XR"
{ echo 'output * bg #f6f4ef solid_color'; echo 'output HEADLESS-1 resolution 1366x768'
  # Writer's screen takes what writer.conf's WINDOW matches, as carrel-apply writes it.
  echo "assign [app_id=\"$(. "$SRC/package/usr/lib/carrel/apps/writer.conf"; echo "$WINDOW")\"] workspace writer"
  printf '%s\n' 'bar {' '    position top' '    height 22' '    mode dock' '    tray_output none' \
    '    status_command tail -f /dev/null' '}'
  grep -E '^(default_border|default_floating_border|hide_edge_borders|client\.|font |titlebar_|title_align|for_window \[app_id="\^libreoffice|(assign|no_focus|for_window) \[app_id="\^io)' \
    "$SRC/package/usr/lib/carrel/sway.conf"; } > /tmp/sway-lab.conf
# carrel-writer starts the tab bar from where Haint Blue installs it.
mkdir -p /usr/lib/carrel/bin && cp "$SRC/package/usr/lib/carrel/bin/carrel-writer-tabs" "$SRC/package/usr/lib/carrel/bin/carrel-writer-ghost" /usr/lib/carrel/bin/
cp /tmp/sway-lab.conf "$OUT/sway-lab.conf"
su writer -c "XDG_RUNTIME_DIR=$XR WLR_BACKENDS=headless WLR_RENDERER=pixman WLR_LIBINPUT_NO_DEVICES=1 sway -c /tmp/sway-lab.conf" > "$OUT/sway.log" 2>&1 &
sleep 4
SOCK=$(compgen -G "$XR/sway-ipc.*.sock" | head -n 1)
WD=$(cd "$XR" && for f in wayland-[0-9]*; do [[ $f == *.lock ]] || echo "$f"; done | head -n 1)
[[ -n $SOCK && -n $WD ]] && ok "sway running headless" || bad "sway didn't start (sway.log)"
# Its bar takes the top 22 px, as Haint Blue's does on a Mac (the tab bar sits under it).
sleep 2
bar_top=$(su writer -c "XDG_RUNTIME_DIR=$XR SWAYSOCK=$SOCK swaymsg workspace writer >/dev/null; XDG_RUNTIME_DIR=$XR SWAYSOCK=$SOCK swaymsg -t get_workspaces" \
  | python3 -c 'import json,sys; print(next(w["rect"]["y"] for w in json.load(sys.stdin) if w["focused"]))' 2>/dev/null)
pgrep -a swaybar > "$OUT/swaybar.txt" 2>&1
[[ $bar_top == 22 ]] && ok "The bar takes the top 22 px" || bad "The bar doesn't take the top 22 px (workspace from y=$bar_top; swaybar.txt)"
asw() { su writer -c "XDG_RUNTIME_DIR=$XR SWAYSOCK=$SOCK WAYLAND_DISPLAY=$WD $*"; }
shot() { asw "grim /tmp/$1.png"; cp "/tmp/$1.png" "$OUT/"; }
asw "swaymsg workspace writer" >/dev/null
# The window rules Haint Blue adds once the screen is known (the panel's places, and Writer's
# ghost in its corner from its first frame), as sway.conf runs it on a Mac.
asw "python3 -I $SRC/package/usr/lib/carrel/bin/carrel-panel-place"
tree() { asw "swaymsg -t get_tree" > "$OUT/$1.json"; python3 - "$OUT/$1.json" <<'PY'
import json, sys
def walk(n, out):
    if (n.get("app_id") or "").startswith("libreoffice"):
        out.append(f'{n["app_id"]}|{n.get("name")}|tab={n.get("deco_rect", {}).get("height", 0)}|opacity={n.get("opacity", 1)}|top={n.get("rect", {}).get("y")}')
    if (n.get("app_id") or "") == "io.carrel.writer-tabs":
        r = n.get("rect", {})
        out.append(f'tabbar|y={r.get("y")}|h={r.get("height")}|w={r.get("width")}|visible={n.get("visible")}')
    for c in n.get("nodes", []) + n.get("floating_nodes", []):
        walk(c, out)
    return out
print("\n".join(walk(json.load(open(sys.argv[1])), [])))
PY
}
# Two documents in the Writing folder (the newer one opens at start).
su writer -c "mkdir -p $H/Writing && cd $H/Writing && printf 'Chapter one.\n' > 'Chapter One.txt' && printf 'Notes.\n' > 'Notes & Ideas.txt' \
  && soffice -env:UserInstallation=file:///tmp/convert-profile --headless --convert-to odt 'Chapter One.txt' 'Notes & Ideas.txt' >/dev/null 2>&1 \
  && rm -f *.txt && touch 'Notes & Ideas.odt'"
ls "$H/Writing"
settings paper on
su writer -c "cd $H && HOME=$H XDG_RUNTIME_DIR=$XR SWAYSOCK=$SOCK WAYLAND_DISPLAY=$WD dbus-launch python3 -I $SRC/package/usr/lib/carrel/bin/carrel-writer" > "$OUT/carrel-writer.out" 2>&1 &
sleep 40
t=$(tree tabs-1); echo "$t" > "$OUT/tabs-1.txt"; shot tabs-1
if [[ $(grep -c '^libreoffice-writer|' <<<"$t") == 1 ]] && grep -q 'tab=0|' <<<"$t" && ! grep -q '^tabbar|.*visible=True' <<<"$t"; then ok "One document: no tab bar"; else bad "One document: $t"; fi
su writer -c "cd $H/Writing && HOME=$H XDG_RUNTIME_DIR=$XR WAYLAND_DISPLAY=$WD SAL_USE_VCLPLUGIN=gtk3 GDK_BACKEND=wayland soffice -env:UserInstallation=file://$H/.config/carrel-writer --nologo '$H/Writing/Chapter One.odt'" >/dev/null 2>&1 &
sleep 15
t=$(tree tabs-2); echo "$t" > "$OUT/tabs-2.txt"; shot tabs-2
if [[ $(grep -c '^libreoffice-writer|' <<<"$t") == 2 ]] && grep -q '^tabbar|y=22|h=34|w=1366|visible=True' <<<"$t"; then ok "Two documents: Haint Blue's tab bar, across the top"; else bad "Two documents: $t"; fi
# The documents start below the tab bar (room made for it), not under it.
if ! grep '^libreoffice-writer|' <<<"$t" | grep -qv '|top=\(5[6-9]\|[6-9][0-9]\)$'; then ok "Two documents: below the tab bar"; else bad "Documents under the tab bar: $t"; fi
# Clicking the tabs. A headless sway has no mouse, so a second copy of the tab bar runs on the
# X screen (Xvfb), talking to the same sway, and xdotool clicks it: GTK's own click handling
# (where a ✕ inside a tab's button never got a click) and what each click does to Writer.
XT=/tmp/xdg-tabs; mkdir -p "$XT"; chown writer "$XT"; chmod 700 "$XT"
su writer -c "XDG_RUNTIME_DIR=$XT SWAYSOCK=$SOCK DISPLAY=:99 GDK_BACKEND=x11 python3 -I $SRC/package/usr/lib/carrel/bin/carrel-writer-tabs" > "$OUT/tabs-x11.log" 2>&1 &
sleep 6
DISPLAY=:99 import -window root "$OUT/tabs-x11.png" 2>/dev/null
cp "$XT/carrel-writer-tabs.json" "$OUT/" 2>/dev/null
spot() {   # back|front tab|close -> "x y" on the X screen
  python3 -c '
import json, sys
tabs = json.load(open(sys.argv[1]))
t = next(t for t in tabs if t["front"] == (sys.argv[2] == "front"))
print(*t[sys.argv[3]])' "$XT/carrel-writer-tabs.json" "$1" "$2" 2>/dev/null
}
front_name() { python3 -c 'import json,sys; print(next(t["name"] for t in json.load(open(sys.argv[1])) if t["front"]))' "$XT/carrel-writer-tabs.json" 2>/dev/null; }
before=$(front_name); xy=$(spot back tab)
if [[ -n $xy ]]; then
  DISPLAY=:99 xdotool mousemove $xy click 1; sleep 3
  after=$(front_name)
  if [[ -n $after && $after != "$before" ]]; then ok "Clicking a tab shows that document ($before -> $after)"; else bad "Clicking a tab didn't switch ($before -> $after)"; fi
else bad "The tab bar didn't say where its tabs are (carrel-writer-tabs.json)"; fi
# Its ✕ closes that document (an unchanged one closes without asking).
xy=$(spot front close)
[[ -n $xy ]] && DISPLAY=:99 xdotool mousemove $xy click 1
sleep 6
t=$(tree tabs-3); echo "$t" > "$OUT/tabs-3.txt"; shot tabs-3
if [[ $(grep -c '^libreoffice-writer|' <<<"$t") == 1 ]]; then ok "A tab's ✕ closes its document"; else bad "A tab's ✕ didn't close it: $t"; fi
if [[ $(grep -c '^libreoffice-writer|' <<<"$t") == 1 ]] && grep -q 'tab=0|' <<<"$t" && ! grep -q '^tabbar|.*visible=True' <<<"$t"; then ok "Back to one document: tab bar gone"; else bad "After closing one: $t"; fi
# (Closing the last document with LibreOffice's own ✕ needs a mouse on sway's screen:
# tests/writer-tabs-test.py checks what carrel-writer does then.)
if grep -q 'libreoffice-startcenter|.*opacity=1' "$OUT"/tabs-*.txt; then bad "A start screen showed"; else ok "No start screen showed"; fi

# Writer's ghost (focus mode is on): bottom right on Writer's screen, as in Docs and Word, never
# taking the focus from the page; its Focus mode switch brings the toolbars back, and away, live.
ghost=$(asw "swaymsg -t get_tree" | python3 -c '
import json, sys
def walk(n, ws):
    if n.get("type") == "workspace": ws = n.get("name")
    if n.get("app_id") == "io.carrel.writer-ghost":
        r = n["rect"]; print(ws, n["type"], n.get("focused"), r["x"] + r["width"], r["y"] + r["height"])
    for c in n.get("nodes", []) + n.get("floating_nodes", []): walk(c, ws)
walk(json.load(sys.stdin), None)')
out_w=$(asw "swaymsg -t get_outputs" | python3 -c 'import json,sys; o=json.load(sys.stdin)[0]["rect"]; print(o["x"]+o["width"], o["y"]+o["height"])')
echo "$ghost / output $out_w" > "$OUT/ghost.txt"
read -r g_ws g_type g_focused g_right g_bottom <<<"$ghost"
read -r o_right o_bottom <<<"$out_w"
if [[ $g_ws == writer && $g_type == floating_con && $g_focused == False && $g_right == $((o_right - 18)) && $g_bottom == $((o_bottom - 18)) ]]; then
  ok "Writer's ghost: bottom right on Writer's screen (18 px in, as in Docs and Word), the page keeps the focus"
else bad "Writer's ghost isn't where Docs and Word have it (ghost.txt: $ghost)"; fi
# Whether Writer's toolbars show (LibreOffice, through its pipe).
bars() { su writer -c "HOME=$H XDG_RUNTIME_DIR=$XR python3 -I -" 2>/dev/null <<'PY'
import uno
local = uno.getComponentContext()
ctx = local.ServiceManager.createInstanceWithContext("com.sun.star.bridge.UnoUrlResolver", local).resolve(
    "uno:pipe,name=carrel-writer;urp;StarOffice.ComponentContext")
d = ctx.ServiceManager.createInstanceWithContext("com.sun.star.frame.Desktop", ctx)
f = d.getCurrentFrame() or d.getFrames().getByIndex(0)
print(bool(f.LayoutManager.isElementVisible("private:resource/toolbar/standardbar")))
PY
}
# One focus mode everywhere (QA, AQ on 1.81.29): the panel's setting, followed live (carrel-writer
# owns Writer's bars); the ghost stays with focus off (the way to turn it back on), lifted clear of
# the status bar while it shows.
before=$(bars); echo off > /var/lib/carrel/focus; sleep 2; off_bars=$(bars)
ghosts=$(pgrep -fc 'python3 -I /usr/lib/carrel/bin/carrel-writer-ghost' || true)
shot writer-ghost-focus-off
echo on > /var/lib/carrel/focus; sleep 2; on_bars=$(bars)
echo "toolbars: $before, panel off $off_bars, panel on $on_bars; ghosts with focus off: $ghosts" > "$OUT/focus-follow.txt"
[[ "$before $off_bars $on_bars" == "False True False" ]] && ok "The panel's focus setting, live in Writer: the toolbars back, then away again" \
  || bad "Writer didn't follow the panel's focus setting (focus-follow.txt)"
[[ $ghosts == 1 ]] && ok "Writer's ghost stays with focus mode off (one ghost)" || bad "Writer's ghost with focus off: $ghosts running (focus-follow.txt)"
shot writer-ghost

# The ghost by hand, as on a Mac (QA, 1.81.6: it must match the Docs/Word ghost): hovered, the
# label beside it at once; clicked, the card above it (with the other apps, from a stand-in for
# the panel's /api/apps); a second click closes it; its Focus mode row writes the panel's setting
# (the stand-in's POST /api/look saves it as the panel does), and Writer follows.
# Headless sway gives windows no pointer until a pointer device exists: wlrctl makes a virtual
# one, kept alive past its exit (a library whose destructor waits), then sway's own seat
# commands move it and click.
printf '#include <unistd.h>\n__attribute__((destructor)) static void hold(void) { pause(); }\n' > /tmp/hold.c
gcc -shared -fPIC -o /tmp/hold.so /tmp/hold.c && chmod a+r /tmp/hold.so
python3 - >/dev/null 2>&1 <<'PY' &
import http.server, json
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        d = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
        ok = self.path == "/api/look" and "focus" in d and self.headers.get("X-Writerdeck") == "1"
        if ok:
            with open("/var/lib/carrel/focus", "w") as f: f.write("on" if d["focus"] else "off")
            with open("/tmp/panel-posts.txt", "a") as f: f.write(json.dumps(d) + "\n")
        b = json.dumps({"ok": ok, "look": "paper", "focus": bool(d.get("focus"))}).encode()
        self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        b = json.dumps({"apps": [{"id": "docs", "label": "Google Docs"}, {"id": "word", "label": "Microsoft Word"},
                                 {"id": "writer", "label": "LibreOffice Writer", "local": True}]}).encode()
        self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(b)
    def log_message(self, *a): pass
http.server.HTTPServer(("127.0.0.1", 8099), H).serve_forever()
PY
STUB=$!
su writer -c "XDG_RUNTIME_DIR=$XR WAYLAND_DISPLAY=$WD LD_PRELOAD=/tmp/hold.so wlrctl pointer move 1 1" >/dev/null 2>&1 &
sleep 1
read -r gx gy <<<"$(asw "swaymsg -t get_tree" | python3 -c '
import json, sys
def w(n):
    if n.get("app_id") == "io.carrel.writer-ghost": r = n["rect"]; print(r["x"] + r["width"] // 2, r["y"] + r["height"] // 2); return True
    return any(w(c) for c in n.get("nodes", []) + n.get("floating_nodes", []))
w(json.load(sys.stdin))')"
click() { asw "swaymsg seat seat0 cursor press button1" >/dev/null; asw "swaymsg seat seat0 cursor release button1" >/dev/null; }
bright() { convert "$OUT/$1.png" -crop "$2" -colorspace Gray -format '%[fx:int(100*mean)]' info: 2>/dev/null || echo -1; }
if [[ -n ${gx:-} ]]; then
  card="160x110+$((gx - 180))+$((gy - 200))"; beside="140x12+$((gx - 180))+$((gy - 6))"
  shot ghost-0-rest
  asw "swaymsg seat seat0 cursor set $gx $gy" >/dev/null; sleep 1; shot ghost-1-hover
  click; sleep 1.5; shot ghost-2-menu
  click; sleep 1.5; shot ghost-3-second-click
  rest=$(bright ghost-0-rest "$beside"); lab=$(bright ghost-1-hover "$beside")
  open=$(bright ghost-2-menu "$card"); shut=$(bright ghost-3-second-click "$card")
  echo "label beside: $rest% at rest, $lab% hovered; card: $open% open, $shut% after a second click" > "$OUT/ghost-clicks.txt"
  (( lab < 40 && rest > 60 )) && ok "Hovering Writer's ghost: its label beside it at once ($rest% -> $lab% bright)" \
    || bad "Hovering Writer's ghost: no label beside it (ghost-clicks.txt, ghost-1-hover.png)"
  (( open < 35 && shut > 60 )) && ok "Clicking it: the ink card above it; a second click closes it ($open% / $shut% bright)" \
    || bad "Clicking Writer's ghost: no card, or a second click didn't close it (ghost-clicks.txt, ghost-2-menu.png)"
  # The card's first row is Focus mode (its switch is on: the toolbars are away).
  click; sleep 1.5; asw "swaymsg seat seat0 cursor set $((gx - 90)) $((gy - 195))" >/dev/null; sleep 0.5; shot ghost-4-row
  click; sleep 3; shot ghost-5-focus-off
  back=$(bars); setting=$(cat /var/lib/carrel/focus); cp /tmp/panel-posts.txt "$OUT/" 2>/dev/null
  [[ $setting == off && $back == True ]] && ok "Its Focus mode row, clicked: the panel's setting off (as the web ghosts), and Writer's toolbars back" \
    || bad "Clicking the Focus mode row: the panel's setting $setting, toolbars $back (panel-posts.txt, ghost-4-row.png)"
  # (Focus mode on again, as the panel would: the cases below expect the ghost in its corner, not
  # lifted over the status bar as it is with focus off.)
  echo on > /var/lib/carrel/focus; sleep 2
  # "Switch to…" from its card, then back on Writer's screen: the keys are the document's (QA,
  # 1.81.12: the click gave the ghost sway's focus, the screen got it back on return, and
  # typing went nowhere). Read from sway's focus (a virtual keyboard types nothing into GTK
  # windows in a headless sway, here or locally). The card's last row is the last app, its
  # bottom 16 px above the ghost (the card's padding and its gap). carrel-switch here only
  # shows that app's screen.
  printf '#!/bin/sh\nswaymsg "workspace $1" >/dev/null\n' > /usr/lib/carrel/bin/carrel-switch
  chmod 755 /usr/lib/carrel/bin/carrel-switch
  read -r gx gy <<<"$(asw "swaymsg -t get_tree" | python3 -c '
import json, sys
def w(n):
    if n.get("app_id") == "io.carrel.writer-ghost": r = n["rect"]; print(r["x"] + r["width"] // 2, r["y"] + r["height"] // 2); return True
    return any(w(c) for c in n.get("nodes", []) + n.get("floating_nodes", []))
w(json.load(sys.stdin))')"
  asw "swaymsg seat seat0 cursor set $gx $gy" >/dev/null; sleep 0.5
  focus_now() { asw "swaymsg -t get_tree" | python3 -c '
import json, sys
def w(n):
    if n.get("focused"): print(n.get("app_id") or n.get("type")); return True
    return any(w(c) for c in n.get("nodes", []) + n.get("floating_nodes", []))
w(json.load(sys.stdin))'; }
  click; sleep 1.5; shot ghost-6-menu-again; clicked=$(focus_now)
  asw "swaymsg seat seat0 cursor set $((gx - 90)) $((gy - 20 - 16 - 16))" >/dev/null; sleep 0.5
  click; sleep 2
  went=$(asw "swaymsg -t get_workspaces" | python3 -c 'import json,sys; print(next(w["name"] for w in json.load(sys.stdin) if w["focused"]))')
  asw "swaymsg workspace writer" >/dev/null; sleep 2; back=$(focus_now)
  echo "focus with the card open: $clicked; Switch to… went to: $went; focus back on Writer's screen: $back" > "$OUT/ghost-switch-typing.txt"
  if [[ $went != writer && $back == libreoffice-* ]]; then ok "Switch to… from the ghost, then back on Writer's screen: the keys are the document's ($back; with the card open: $clicked)"
  else bad "After Switch to… from the ghost and back, the keys aren't the document's (ghost-switch-typing.txt, ghost-6-menu-again.png)"; fi
else bad "No ghost window to click"; fi
kill "$STUB" 2>/dev/null; pkill -f "wlrctl pointer"

# Its first frames (Austin, 1.81.10: at Writer's first start it showed in the middle of the
# screen for about a second, then jumped to its corner; floating windows open in the middle).
# Started again while filmed, it's never seen in the middle, and is in its corner at the end.
# Since 1.81.31 carrel-writer starts it again itself when it exits (QA, AU): carrel-writer is held
# (SIGSTOP) while the ghost is ended and the frame before is taken, then let go on film, so what's
# filmed is that restart, the way a ghost comes back on a Mac.
# (carrel-writer itself: python3's own line; sh -c's and dbus-launch's end the same way.)
CW=$(pgrep -u writer -f "^python3 -I .*/carrel-writer$" | head -n 1)
kill -STOP "$CW"
pkill -u writer -f carrel-writer-ghost; sleep 2
pgrep -u writer -f carrel-writer-ghost >/dev/null && bad "A ghost still runs with carrel-writer held (pid ${CW:-none}): the first frames can't be filmed"
read -r wx wy ww wh < <(asw "swaymsg -t get_workspaces" | python3 -c '
import json, sys
r = next(w["rect"] for w in json.load(sys.stdin) if w["focused"]); print(r["x"], r["y"], r["width"], r["height"])')
mid="80x80+$((wx + ww / 2 - 40))+$((wy + wh / 2 - 40))"; corner="40x40+$((wx + ww - 58))+$((wy + wh - 58))"
asw "grim /tmp/gf-ref.png"
asw "sh -c 'i=10; while [ \$i -lt 60 ]; do grim /tmp/gf-\$i.png; i=\$((i + 1)); sleep 0.04; done'" & film=$!
sleep 0.3
kill -CONT "$CW"
wait $film
differs() {   # frame region -> how many pixels differ from the frame before the ghost started
  convert \( /tmp/gf-ref.png -crop "$2" +repage \) \( "/tmp/gf-$1.png" -crop "$2" +repage \) -compose difference \
    -composite -colorspace Gray -threshold 12% -format '%[fx:int(w*h*mean)]' info: 2>/dev/null || echo 0
}
seen_mid=0 frames=0
for f in /tmp/gf-[0-9]*.png; do
  n=$(basename "$f" .png); n=${n#gf-}; frames=$((frames + 1))
  (( $(differs "$n" "$mid") > 100 )) && seen_mid=$((seen_mid + 1))
done
last=$(ls /tmp/gf-[0-9]*.png | sort -V | tail -n 1); last=$(basename "$last" .png); last=${last#gf-}
in_corner=$(differs "$last" "$corner"); cp "/tmp/gf-$last.png" "$OUT/ghost-first-frames-last.png"
echo "frames $frames, in the middle in $seen_mid, corner differs by $in_corner px at the end" > "$OUT/ghost-first-frames.txt"
if (( seen_mid == 0 && in_corner > 100 )); then ok "Writer's ghost starts in its corner: never in the middle ($frames frames filmed)"
else bad "Writer's ghost showed in the middle as it started, or never came ($(cat "$OUT/ghost-first-frames.txt"))"; fi
grep "ghost restarted" "$XR/carrel-writer.log" > "$OUT/ghost-restarted.txt" || true
n_ghosts=$(pgrep -u writer -fc 'carrel-writer-ghost' || true)
if grep -q "ghost restarted (it exited, status" "$OUT/ghost-restarted.txt" && [[ $n_ghosts == 1 ]]; then
  ok "carrel-writer brought the ended ghost back, one of it, and logged it (QA, AU)"
else bad "carrel-writer didn't bring the ghost back as one, logged (ghosts $n_ghosts; ghost-restarted.txt)"; fi
# Started while another app's screen shows (focus mode turned on from the panel over Docs; Austin,
# 1.81.11: it went onto Word's screen, and Writer's had none): it stays on Writer's screen, and
# is in its corner when Writer's screen shows. Then a stray one (as 1.81.11 left it on a Mac)
# goes back at the next switch.
ghost_at() { asw "swaymsg -t get_tree" | python3 -c '
import json, sys
def walk(n, ws):
    if n.get("type") == "workspace": ws = n.get("name")
    if n.get("app_id") == "io.carrel.writer-ghost":
        r = n["rect"]; print(ws, r["x"] + r["width"], r["y"] + r["height"]); return True
    return any(walk(c, ws) for c in n.get("nodes", []) + n.get("floating_nodes", []))
walk(json.load(sys.stdin), None)'; }
# (Ended with Docs showing: carrel-writer starts it again, within 10 s of its last start: AU.)
asw "swaymsg workspace docs" >/dev/null; sleep 1
pkill -u writer -f carrel-writer-ghost
away=""; for _ in $(seq 1 30); do sleep 0.5; away=$(ghost_at); [[ -n $away ]] && break; done
sleep 2; away=$(ghost_at)
asw "swaymsg workspace writer" >/dev/null; sleep 3; back=$(ghost_at)
asw "swaymsg '[app_id=\"^io\\.carrel\\.writer-ghost\$\"] move container to workspace docs'" >/dev/null; sleep 1
asw "swaymsg workspace docs" >/dev/null; sleep 3; stray=$(ghost_at)
asw "swaymsg workspace writer" >/dev/null; sleep 2
echo "started with Docs showing: $away; Writer shown: $back; after a stray move and a switch: $stray" > "$OUT/ghost-away.txt"
read -r _ bx by <<<"$back"
if [[ $away == writer* && $back == writer* && $bx == $((wx + ww - 18)) && $by == $((wy + wh - 18)) && $stray == writer* ]]; then
  ok "Writer's ghost started while Docs showed stays on Writer's screen, in its corner there; a stray one goes back"
else bad "Writer's ghost left Writer's screen, or isn't in its corner (ghost-away.txt)"; fi

# The panel's look and focus mode, followed by the open Writer (Austin, 1.81.8: Dark to Paper
# changed Docs and Word, and Writer only at its next start). The page in the middle of the
# screen: dark in Dark, light again in Paper; focus mode off brings the toolbars, on hides them.
# (The ghost no longer comes and goes with focus mode: AQ, checked above.)
page="240x160+563+340"
echo paper > /var/lib/carrel/look; sleep 3; shot live-0-paper
echo dark > /var/lib/carrel/look; sleep 5; shot live-1-dark
echo paper > /var/lib/carrel/look; sleep 5; shot live-2-paper-again
p0=$(bright live-0-paper "$page"); p1=$(bright live-1-dark "$page"); p2=$(bright live-2-paper-again "$page")
grep -E "look (dark|paper) \(from the panel\)|couldn't change" "$XR/carrel-writer.log" > "$OUT/live-look.txt"
if (( p0 > 60 && p1 < 40 && p2 > 60 )); then ok "Writer follows the panel's look while open: Paper $p0%, Dark $p1%, Paper again $p2% bright"
else bad "Writer didn't follow the panel's look while open (Paper $p0%, Dark $p1%, Paper again $p2%; live-look.txt, live-*.png)"; fi
# The same with another app's screen showing, as from the panel over Docs (QA, 1.81.12): the
# hidden Writer takes Dark, and its page is dark when its screen shows.
asw "swaymsg workspace docs" >/dev/null; sleep 1
echo dark > /var/lib/carrel/look; sleep 6
asw "swaymsg workspace writer" >/dev/null; sleep 2; shot live-5-dark-while-hidden
p5=$(bright live-5-dark-while-hidden "$page")
echo paper > /var/lib/carrel/look; sleep 5
(( p5 < 40 )) && ok "Dark chosen while Docs' screen showed: Writer's page dark when its screen shows ($p5% bright)" \
  || bad "Dark chosen while Docs' screen showed: Writer's page isn't dark ($p5% bright; live-5-dark-while-hidden.png)"
echo off > /var/lib/carrel/focus; sleep 4
off_bars=$(bars); shot live-3-focus-off
echo on > /var/lib/carrel/focus; sleep 5
on_bars=$(bars); shot live-4-focus-on
if [[ $off_bars == True && $on_bars == False ]]; then
  ok "Writer follows the panel's focus mode while open, its look changed too (off: the toolbars; on: none)"
else bad "Writer didn't follow the panel's focus mode (off: toolbars $off_bars; on: toolbars $on_bars)"; fi

# After a crash, with another screen showing (as on the 11" Air: LibreOffice's recovery window,
# "soffice", opened behind Docs, and Writer never came up; 1.80 then moved it, and it
# flickered): Writer starts again, and its recovery window opens on Writer's screen and stays
# there, the same window, while the other screen keeps showing.
pkill -SEGV -u writer -f soffice.bin; sleep 8; pkill -9 -u writer -f soffice.bin; sleep 1
pkill -u writer -f "carrel-writer$"; sleep 1
asw "swaymsg workspace docs" >/dev/null
su writer -c "cd $H && HOME=$H XDG_RUNTIME_DIR=$XR SWAYSOCK=$SOCK WAYLAND_DISPLAY=$WD dbus-launch python3 -I $SRC/package/usr/lib/carrel/bin/carrel-writer" >> "$OUT/carrel-writer.out" 2>&1 &
recovery() {   # where LibreOffice's windows that aren't documents are: "screen:id app_id" each
  asw "swaymsg -t get_tree" | python3 -c '
import json, sys
def walk(n, ws):
    if n.get("type") == "workspace": ws = n.get("name")
    try: lo = n.get("pid") and open("/proc/%d/comm" % n["pid"]).read().strip() == "soffice.bin"
    except OSError: lo = False
    if lo and not n.get("nodes") and not (n.get("app_id") or "").startswith("libreoffice-"):
        print("%s:%s %s" % (ws, n["id"], n.get("app_id")))
    for c in n.get("nodes", []) + n.get("floating_nodes", []): walk(c, ws)
walk(json.load(sys.stdin), None)'
}
seen=""; for _ in $(seq 1 40); do seen=$(recovery); [[ -n $seen ]] && break; sleep 1; done
echo "$seen" > "$OUT/recovery-window.txt"
samples="$seen"; for _ in $(seq 1 15); do sleep 1; samples+=$'\n'"$(recovery)"; done
echo "$samples" > "$OUT/recovery-15s.txt"
focused=$(asw "swaymsg -t get_workspaces" | python3 -c 'import json,sys; print(next(w["name"] for w in json.load(sys.stdin) if w["focused"]))')
shot recovery
if [[ -z $seen ]]; then bad "After a crash: no recovery window within 40 s (recovery-window.txt)"
elif [[ $seen != writer:* ]]; then bad "After a crash: the recovery window opened off Writer's screen: $seen"
elif [[ $(sort -u <<<"$samples" | grep -c .) != 1 ]]; then bad "After a crash: the recovery window moved or flickered (recovery-15s.txt)"
else ok "After a crash, another screen showing: the recovery window opens on Writer's screen and stays ($seen)"; fi
[[ $focused == docs ]] && ok "And the screen showing stays as it was" || bad "The screen showing changed to $focused"

# After a power cut, LibreOffice's lock files are empty (written without fsync; QA, 1.81): an
# empty settings lock asked whether another instance used them ("No" quit, at every start), and
# an empty .~lock beside the document called it corrupted and opened it read-only. Now: Writer
# opens the document, editable, with no question.
pkill -u writer -f "carrel-writer$"; pkill -9 -u writer -f soffice.bin; sleep 1
# (Only the lock files: as if LibreOffice had closed normally before, so no recovery is
# pending; a power cut with unsaved work also brings the recovery window, checked above.)
rm -rf "$H/.config/carrel-writer/user/backup"
sed -i '/oor:path="\/org.openoffice.Office.Recovery/d' "$H/.config/carrel-writer/user/registrymodifications.xcu"
last=$(ls -t "$H"/Writing/*.* 2>/dev/null | head -n 1)
: > "$H/.config/carrel-writer/.lock"
[[ -n $last ]] && : > "$(dirname "$last")/.~lock.$(basename "$last")#"
chown -R writer "$H/.config/carrel-writer" "$H/Writing"
asw "swaymsg workspace writer" >/dev/null
su writer -c "cd $H && HOME=$H XDG_RUNTIME_DIR=$XR SWAYSOCK=$SOCK WAYLAND_DISPLAY=$WD dbus-launch python3 -I $SRC/package/usr/lib/carrel/bin/carrel-writer" >> "$OUT/carrel-writer.out" 2>&1 &
windows() {   # each LibreOffice window: "app_id<TAB>title"
  asw "swaymsg -t get_tree" | python3 -c '
import json, sys
def walk(n):
    try: lo = n.get("pid") and open("/proc/%d/comm" % n["pid"]).read().strip() == "soffice.bin"
    except OSError: lo = False
    if lo and not n.get("nodes"): print("%s\t%s" % (n.get("app_id"), n.get("name")))
    for c in n.get("nodes", []) + n.get("floating_nodes", []): walk(c)
walk(json.load(sys.stdin))'
}
got=""; for _ in $(seq 1 40); do got=$(windows); grep -q "^libreoffice-writer" <<<"$got" && break; sleep 1; done
sleep 3; got=$(windows); echo "$got" > "$OUT/after-power-cut.txt"
shot after-power-cut
if ! grep -q "^libreoffice-writer" <<<"$got"; then bad "After a power cut (empty lock files): no document window within 40 s (after-power-cut.txt)"
elif grep -q "^soffice" <<<"$got"; then bad "After a power cut (empty lock files): LibreOffice asked a question (after-power-cut.txt)"
elif grep -qi "read-only" <<<"$got"; then bad "After a power cut (empty lock files): the document opened read-only"
else ok "After a power cut (empty lock files): the document opens, editable, with no question"; fi

# Before a shutdown (QA on 1.81.1: Shut down and Restart stopped LibreOffice with SIGTERM, which
# it treats as a crash: unsaved typing lost, the recovery window at the next start).
# carrel-writer-close saves a named and an untitled document and closes LibreOffice; then
# SIGTERM (as the shutdown sends) finds nothing; the next start is clean. Control: SIGTERM
# without it brings the recovery window.
NAMED="$H/Writing/Before the restart.docx"
type_into() {   # $1: words. Into the named document (made first if it isn't there) and a new one
  su writer -c "cd $H && HOME=$H XDG_RUNTIME_DIR=$XR python3 -I - '$NAMED' '$1'" <<'PY'
import os, sys, threading, time, uno, unohelper
from com.sun.star.beans import PropertyValue
from com.sun.star.awt import XCallback
named, words = sys.argv[1], sys.argv[2]
local = uno.getComponentContext()
resolver = local.ServiceManager.createInstanceWithContext("com.sun.star.bridge.UnoUrlResolver", local)
for _ in range(60):
    try:
        ctx = resolver.resolve("uno:pipe,name=carrel-writer;urp;StarOffice.ComponentContext"); break
    except Exception:
        time.sleep(0.5)
desktop = ctx.ServiceManager.createInstanceWithContext("com.sun.star.frame.Desktop", ctx)
word = PropertyValue(); word.Name, word.Value = "FilterName", "MS Word 2007 XML"
def typing():   # on LibreOffice's main thread, as in vm-test.sh (the Writer pipe stall)
    if os.path.exists(named):
        doc = desktop.loadComponentFromURL(uno.systemPathToFileUrl(named), "_default", 0, ())
    else:
        doc = desktop.loadComponentFromURL("private:factory/swriter", "_blank", 0, ())
        doc.getText().insertString(doc.getText().getEnd(), "Saved before. ", False)
        doc.storeAsURL(uno.systemPathToFileUrl(named), (word,))
    doc.getText().insertString(doc.getText().getEnd(), words + " (named)", False)
    new = desktop.loadComponentFromURL("private:factory/swriter", "_blank", 0, ())
    new.getText().insertString(new.getText().getEnd(), words + " (untitled)", False)
    print("typed:", doc.isModified(), new.isModified(), flush=True)
done = threading.Event()
class OnMain(unohelper.Base, XCallback):
    def notify(self, _data):
        try:
            typing()
        except Exception as e:
            print("failed:", repr(e), flush=True)
        finally:
            done.set()
ctx.ServiceManager.createInstanceWithContext("com.sun.star.awt.AsyncCallback", ctx).addCallback(OnMain(), None)
done.wait(120)
PY
}
start_writer() {
  su writer -c "cd $H && HOME=$H XDG_RUNTIME_DIR=$XR SWAYSOCK=$SOCK WAYLAND_DISPLAY=$WD dbus-launch python3 -I $SRC/package/usr/lib/carrel/bin/carrel-writer" >> "$OUT/carrel-writer.out" 2>&1 &
}
in_docx() { unzip -p "$1" word/document.xml 2>/dev/null | grep -q "$2"; }
recovery_up() {   # within $1 s: a LibreOffice window that isn't a document (the recovery window)
  local w; for _ in $(seq 1 "$1"); do w=$(windows); grep -q "^soffice" <<<"$w" && return 0; sleep 1; done; return 1
}
# After a crash, Writer reopened behind Docs' screen and never visited, then a shutdown (QA,
# 1.81.12: closing LibreOffice's recovery window means "Discard"; the close waited its full
# 15 s): the close leaves LibreOffice as it is, at once, and the next start offers the
# recovery again.
pkill -u writer -f "carrel-writer$"; pkill -9 -u writer -f soffice.bin; sleep 1
asw "swaymsg workspace writer" >/dev/null
start_writer; sleep 15
type_into "Typed before the crash." > "$OUT/typed-crash.txt" 2>&1
pkill -SEGV -u writer -f soffice.bin; sleep 8; pkill -9 -u writer -f soffice.bin; sleep 1
pkill -u writer -f "carrel-writer$"; sleep 1
asw "swaymsg workspace docs" >/dev/null
start_writer
if recovery_up 40; then
  sleep 3; windows > "$OUT/recovery-close.txt"; t0=$SECONDS
  su writer -c "HOME=$H XDG_RUNTIME_DIR=$XR python3 -I $SRC/package/usr/lib/carrel/bin/carrel-writer-close"
  took=$((SECONDS - t0)); left=$(windows | grep -c "^soffice" || true)
  grep -a "document recovery is waiting" "$XR/carrel-writer.log" | tail -n 1 >> "$OUT/recovery-close.txt"
  pkill -TERM -u writer -f soffice.bin; sleep 3
  pkill -u writer -f "carrel-writer$"; pkill -9 -u writer -f soffice.bin; sleep 1
  start_writer
  if recovery_up 40; then again=yes; else again=no; fi
  echo "close took ${took} s, recovery windows left: $left, offered again next start: $again" >> "$OUT/recovery-close.txt"
  if (( took < 5 && left >= 1 )) && [[ $again == yes ]] && grep -q "recovery is waiting" "$OUT/recovery-close.txt"; then
    ok "After a crash, Writer behind Docs: the shutdown leaves its recovery alone ($took s), offered again next start"
  else bad "After a crash, Writer behind Docs: the shutdown discarded or waited on the recovery (recovery-close.txt)"; fi
else bad "After a crash (for the shutdown case): no recovery window within 40 s"; fi

# (Then everything typed is saved, with Docs' screen showing, as most shutdowns are.)
pkill -u writer -f "carrel-writer$"; pkill -9 -u writer -f soffice.bin; sleep 1
sed -i '/oor:path="\/org.openoffice.Office.Recovery/d' "$H/.config/carrel-writer/user/registrymodifications.xcu"
rm -rf "$H/.config/carrel-writer/user/backup"; rm -f "$H"/Writing/Untitled*.docx
asw "swaymsg workspace writer" >/dev/null
start_writer; sleep 15
type_into "Typed before the restart." > "$OUT/typed.txt" 2>&1
asw "swaymsg workspace docs" >/dev/null; sleep 1
su writer -c "HOME=$H XDG_RUNTIME_DIR=$XR python3 -I $SRC/package/usr/lib/carrel/bin/carrel-writer-close"
pkill -TERM -u writer -f soffice.bin; sleep 3
untitled=$(ls "$H"/Writing/Untitled*.docx 2>/dev/null | head -n 1)
grep -a "closing for the shutdown\|closed for the shutdown\|Writer ended" "$XR/carrel-writer.log" | tail -5 > "$OUT/closed.txt"
in_docx "$NAMED" "Typed before the restart. (named)" && ok "Before a shutdown: the named document is saved with what was typed" \
  || bad "Before a shutdown: the named document doesn't have what was typed (typed.txt, closed.txt)"
[[ -n $untitled ]] && in_docx "$untitled" "Typed before the restart. (untitled)" \
  && ok "Before a shutdown: the untitled document is saved into Writing ($(basename "$untitled"))" \
  || bad "Before a shutdown: the untitled document wasn't saved into Writing (closed.txt)"
grep -q "Writer ended (status 0)" "$OUT/closed.txt" && ok "LibreOffice closed itself (status 0), before any SIGTERM" \
  || bad "LibreOffice didn't close itself (closed.txt)"
pkill -u writer -f "carrel-writer$"; sleep 1
# The VM test reads "recovery pending" from LibreOffice's settings with this pattern: none now,
# and the SIGTERM control below must find one (QA: the old pattern couldn't match anything).
pending() { python3 -c 'import re,sys; s=open(sys.argv[1]).read(); sys.exit(0 if re.search(r"Office\.Recovery/RecoveryList\"><node oor:name=\"recovery_item_[0-9]+\" oor:op=\"replace\"", s) else 1)' "$H/.config/carrel-writer/user/registrymodifications.xcu"; }
pending && bad "After a clean close: LibreOffice's settings still list a document to recover" \
  || ok "After a clean close: no document listed for recovery (the VM test's pattern)"
start_writer
if recovery_up 30; then bad "After a clean close: the recovery window came up at the next start"
else ok "After a clean close: no recovery window at the next start"; fi
# A dialog left open at the shutdown (QA, 1.81.6: Format > Character open, LibreOffice said no to
# closing and the shutdown waited ~12 s more, then SIGTERM). Now the dialog is closed (as by its
# close button) and LibreOffice closes itself, with what was typed saved, well inside the time.
dialog_case() {   # $1: name, $2: the command that opens the dialog
  type_into "Typed with $1 open." > "$OUT/typed-$1.txt" 2>&1
  su writer -c "cd $H && HOME=$H XDG_RUNTIME_DIR=$XR timeout 60 python3 -I - '$2'" > "$OUT/dialog-$1.out" 2>&1 <<'PY' &
import sys, time, uno
local = uno.getComponentContext()
ctx = local.ServiceManager.createInstanceWithContext("com.sun.star.bridge.UnoUrlResolver", local) \
    .resolve("uno:pipe,name=carrel-writer;urp;StarOffice.ComponentContext")
desktop = ctx.ServiceManager.createInstanceWithContext("com.sun.star.frame.Desktop", ctx)
helper = ctx.ServiceManager.createInstanceWithContext("com.sun.star.frame.DispatchHelper", ctx)
print("opening", sys.argv[1], flush=True)
helper.executeDispatch(desktop.getCurrentFrame(), sys.argv[1], "", 0, ())   # waits while it's open
print("closed", flush=True)
PY
  sleep 5; windows > "$OUT/dialog-$1-windows.txt"; shot "dialog-$1"
  local before; before=$(wc -l < "$XR/carrel-writer.log")
  local t0=$SECONDS
  su writer -c "HOME=$H XDG_RUNTIME_DIR=$XR python3 -I $SRC/package/usr/lib/carrel/bin/carrel-writer-close"
  local took=$((SECONDS - t0))
  sleep 2; tail -n +"$((before + 1))" "$XR/carrel-writer.log" > "$OUT/closed-$1.txt"
  if in_docx "$NAMED" "Typed with $1 open. (named)" && grep -q "Writer ended (status 0)" "$OUT/closed-$1.txt" && (( took <= 8 )); then
    ok "$1 open at the shutdown: saved, and LibreOffice closed itself in ${took} s ($(grep -o 'terminate [A-Za-z]*[^,]*' "$OUT/closed-$1.txt" | head -n 1))"
  else bad "$1 open at the shutdown: took ${took} s (closed-$1.txt, dialog-$1-windows.txt, dialog-$1.png)"; fi
  pkill -9 -u writer -f soffice.bin; pkill -u writer -f "carrel-writer$"; sleep 1
  start_writer; sleep 15
}
dialog_case "Format-Character" ".uno:FontDialog"
dialog_case "Save-As" ".uno:SaveAs"

# The control: typed, then SIGTERM only.
type_into "Typed, then SIGTERM only." > "$OUT/typed-control.txt" 2>&1
pkill -TERM -u writer -f soffice.bin; sleep 3; pkill -u writer -f "carrel-writer$"; sleep 1
cp "$H/.config/carrel-writer/user/registrymodifications.xcu" "$OUT/registry-after-sigterm.xcu" 2>/dev/null
pending && ok "Control: after SIGTERM alone, the VM test's pattern finds the document listed for recovery" \
  || bad "Control: after SIGTERM alone, the VM test's pattern finds nothing (registry-after-sigterm.xcu)"
start_writer
if recovery_up 40; then ok "Control: SIGTERM alone still brings the recovery window (the check can tell)"
else bad "Control: SIGTERM alone brought no recovery window (the check can't tell)"; fi
shot after-close
cp "$XR/carrel-writer.log" "$OUT/" 2>/dev/null
pkill -u writer -f soffice.bin; pkill -u writer -f carrel-writer-tabs; pkill -u writer sway

echo; if (( fails )); then echo "$fails FAILED"; exit 1; else echo "ALL WRITER CHECKS PASSED"; fi

#!/bin/bash
# The look add-on's page script (assets/paper-ext/look.js) in a headless browser, on a page
# shaped like a Google Docs document: the paper look (its filter), focus mode (Docs' minimal
# editor address), the ghost button, the toolbar coming back, and focus mode giving up rather
# than hiding the writing. The page enforces Trusted Types like Google's signed-in pages: the
# add-on must not build anything from HTML text there.
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME=${CHROME:-$(command -v chromium || command -v chromium-browser || command -v google-chrome || true)}
[[ -n $CHROME ]] || { echo "SKIP: no browser"; exit 0; }
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
fail=0
page() {   # name, look, focus, toolbar, editor height[, path: Docs' home page is /document/u/0/]
  cat > "$T/$1.html" <<HTML
<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
<script>
window.__haintHost = "docs.google.com";
window.__haintPath = "${6:-}" || (new URLSearchParams(location.search).get("rm") === "minimal" ? "/document/d/test/view" : "/document/d/test/edit");
try { sessionStorage.setItem("haintToolbar", "$4" === "true" ? "1" : ""); } catch (e) {}
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => cb(m.q === "look" ? { look: "$2", focus: $3, toolbar: $4 } : { ok: true }) } };
</script><script src="$PWD/assets/paper-ext/look.js"></script></head>
<body><div id="docs-chrome" style="height:120px">menus</div>
<div id="docs-editor-container"><div id="docs-editor" style="height:$5"><div class="kix-appview-editor" style="height:300px">the page</div></div></div>
<a aria-label="Google apps" href="https://www.google.com/intl/en/about/products?tab=dh" role="button">apps</a>
<pre id="out"></pre>
<script>setTimeout(() => {
  const c = getComputedStyle(document.getElementById("docs-chrome")).display;
  const veil = !!document.getElementById("haint-paper") && [...document.querySelectorAll("style")].some((s) => s.textContent.includes("url(#haint-paper)"));
  const button = !!document.querySelector("button.haint-ghost[aria-label]");
  const gray = false;
  const lab = document.querySelector("button.haint-ghost .haint-ghost-label");
  const label = lab ? lab.textContent.replace(/ /g, "_") : "none";
  const min = new URLSearchParams(location.search).get("rm") === "minimal";
  const sc = document.querySelector(".kix-appview-editor");
  const pad = getComputedStyle(sc).paddingTop + "/" + sc.getBoundingClientRect().height;
  const grid = getComputedStyle(document.querySelector('[aria-label="Google apps"]')).display;
  document.getElementById("out").textContent = "RESULT min=" + min + " chrome=" + c + " veil=" + veil + " button=" + button + " gray=" + gray + " label=" + label + " scroller=" + pad + " grid=" + grid;
}, 3500);</script></body></html>
HTML
}
run() {   # name, expected
  local got
  got=$("$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files \
    --virtual-time-budget=6000 --dump-dom "file://$T/$1.html" 2>/dev/null | grep -o 'RESULT min=[a-z]* chrome=[a-z][^<]*' | head -n 1 || true)
  if [[ $got == "RESULT $2" ]]; then echo "ok    $1: $2"; else echo "FAIL  $1: wanted '$2', got '$got'"; fail=1; fi
}
page paper-focus paper true false 600px;   run paper-focus "min=true chrome=none veil=true button=true gray=false label=Exit_focus_mode scroller=0px/300 grid=none"
page old-haint haint true false 600px;     run old-haint "min=true chrome=none veil=true button=true gray=false label=Exit_focus_mode scroller=0px/300 grid=none"
page paper-regular paper false false 600px; run paper-regular "min=false chrome=block veil=true button=false gray=false label=none scroller=0px/300 grid=none"
page toolbar-back paper true true 600px;   run toolbar-back "min=false chrome=block veil=true button=true gray=false label=Focus_mode scroller=0px/300 grid=none"
page color-focus color true false 600px;   run color-focus "min=true chrome=none veil=false button=true gray=false label=Exit_focus_mode scroller=0px/300 grid=none"
page writing-hidden paper true false "40px !important"; run writing-hidden "min=true chrome=block veil=true button=false gray=false label=none scroller=0px/300 grid=none"
# Docs' home page: the ghost is there too (it sets whether documents open in focus mode).
page docs-home paper true false 600px /document/u/0/;   run docs-home "min=false chrome=block veil=true button=true gray=false label=Exit_focus_mode scroller=0px/300 grid=none"
page docs-home-bars paper true true 600px /document/u/0/; run docs-home-bars "min=false chrome=block veil=true button=true gray=false label=Focus_mode scroller=0px/300 grid=none"
page docs-home-off paper false false 600px /document/u/0/; run docs-home-off "min=false chrome=block veil=true button=false gray=false label=none scroller=0px/300 grid=none"
# Docs' focus mode is colours only: on a long document (50 pages, scrolled to page 30) with the
# outline and comments open, in suggesting mode, zoomed to 125%, every box is where it is
# without the add-on, the page still scrolls, and a click on a line lands on that line (1.66
# moved the page under Docs, and clicks selected the line below).
layout_page() {   # name, with the add-on (true/false)
  local addon=""
  [[ $2 == true ]] && addon="<script src=\"$PWD/assets/paper-ext/look.js\"></script>"
  cat > "$T/$1.html" <<HTML
<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
<script>
window.__haintHost = "docs.google.com"; window.__haintPath = "/document/d/test/view";
try { sessionStorage.setItem("haintToolbar", ""); } catch (e) {}
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => cb(m.q === "look" ? { look: "paper", focus: true, toolbar: false } : { ok: true }) } };
</script>$addon
<style>body { margin: 0; } #docs-editor-container { display: flex; }
.navigation-widget { width: 220px; flex: none; } .docos-stream-view { width: 260px; flex: none; }
.kix-appview-editor { height: 300px; overflow: auto; flex: 1; } .kix-page { zoom: 1.25; height: 1056px; margin: 12px auto; width: 816px; }
.kix-lineview { height: 20px; }</style></head>
<body class="docs-suggest-mode"><div id="docs-editor-container"><div id="docs-editor" style="display:contents">
<div class="navigation-widget">outline</div><div class="kix-appview-editor" id="sc"></div><div class="docos-stream-view">comments</div></div></div>
<pre id="out"></pre>
<script>
const sc = document.getElementById("sc");
for (let p = 0; p < 50; p++) { const pg = document.createElement("div"); pg.className = "kix-page";
  for (let l = 0; l < 40; l++) { const ln = document.createElement("div"); ln.className = "kix-lineview"; ln.id = "l" + p + "-" + l; ln.textContent = "line " + l; pg.appendChild(ln); }
  sc.appendChild(pg); }
setTimeout(() => {
  sc.scrollTop += document.getElementById("l30-0").getBoundingClientRect().top - sc.getBoundingClientRect().top - 40;
  const boxes = ["docs-editor-container", "sc", "l30-0", "l30-5", "l49-39"].map((id) => { const r = document.getElementById(id).getBoundingClientRect(); return id + ":" + [r.x, r.y, r.width, r.height].map(Math.round).join(","); });
  for (const c of [".navigation-widget", ".docos-stream-view"]) { const r = document.querySelector(c).getBoundingClientRect(); boxes.push(c + ":" + [r.x, r.y, r.width, r.height].map(Math.round).join(",")); }
  const t = document.getElementById("l30-5").getBoundingClientRect();
  const hit = document.elementFromPoint(t.x + 20, t.y + t.height / 2);
  document.getElementById("out").textContent = "LAYOUT " + boxes.join(" ") + " scrolled=" + (sc.scrollTop > 0) + " hit=" + (hit && hit.id);
}, 3500);</script></body></html>
HTML
}
layout() {   # name
  "$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files --window-size=1280,800 \
    --virtual-time-budget=6000 --dump-dom "file://$T/$1.html?rm=minimal" 2>/dev/null | grep -o 'LAYOUT [^<]*' | head -n 1 || true
}
layout_page layout-plain false; layout_page layout-focus true
want=$(layout layout-plain); got=$(layout layout-focus)
if [[ -n $want && $got == "$want" && $got == *"scrolled=true hit=l30-5" ]]; then
  echo "ok    focus mode on a long document with the outline and comments, suggesting, 125%: layout unchanged, scrolls, clicks land"
else echo "FAIL  focus mode changed Docs' layout: without the add-on '$want', with it '$got'"; fail=1; fi
# Focus mode toggled six times in a row (the ghost button, a second or so apart): every toggle
# opens the document the asked way (Docs' minimal editor, then its usual page, and so on); the
# loop guard counts only hops that don't land where they were meant to. And when Docs refuses
# the minimal editor (sends it back to /edit), the add-on stops after a few tries and leaves
# focus off for the tab, rather than going round in circles.
toggle_page() {   # name, refuse (true/false), how (ghost: its button; panel: the setting)
  cat > "$T/$1.html" <<HTML
<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
<script>
const q = new URLSearchParams(location.search), minimal = q.get("rm") === "minimal";
if ($2 && minimal) { const u = new URL(location.href); u.searchParams.delete("rm"); u.searchParams.set("x", Date.now()); location.replace(u.href); }
window.__haintHost = "docs.google.com"; window.__haintPath = minimal ? "/document/d/test/view" : "/document/d/test/edit";
const log = JSON.parse(sessionStorage.getItem("testLog") || "[]"); log.push(minimal ? "M" : "E");
sessionStorage.setItem("testLog", JSON.stringify(log));
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => cb(m.q === "look" ? { look: "paper", focus: sessionStorage.getItem("testFocus") !== "0", toolbar: false } : { ok: true }) } };
</script><script src="$PWD/assets/paper-ext/look.js"></script></head>
<body><div id="docs-chrome" style="height:120px">menus</div>
<div id="docs-editor-container"><div id="docs-editor" style="height:600px"><div class="kix-appview-editor" style="height:300px">the page</div></div></div>
<pre id="out"></pre>
<script>
function report() {   // (also when a toggle left the page where it was: it wasn't applied)
  const lab = document.querySelector("button.haint-ghost .haint-ghost-label");
  document.getElementById("out").textContent = "TOGGLES " + JSON.parse(sessionStorage.getItem("testLog")).join("") + " label=" + (lab ? lab.textContent.replace(/ /g, "_") : "none");
}
setTimeout(() => {
  const n = +(sessionStorage.getItem("testClicks") || 0), b = document.querySelector("button.haint-ghost");
  if (!$2 && n < 6 && (b || "$3" === "panel")) {   // (with focus off there's no ghost: the panel turns it on)
    sessionStorage.setItem("testClicks", n + 1);
    if ("$3" === "panel") sessionStorage.setItem("testFocus", sessionStorage.getItem("testFocus") === "0" ? "1" : "0"); else b.click();
    setTimeout(report, 5000); return;
  }
  report();
}, 1200);</script></body></html>
HTML
}
toggles() {   # name, expected
  local got
  got=$(timeout 90 "$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files \
    --virtual-time-budget=40000 --dump-dom "file://$T/$1.html" 2>/dev/null | grep -oE 'TOGGLES [EM]+ label=[A-Za-z_]+' | head -n 1 || true)
  if [[ $got == "TOGGLES $2" ]]; then echo "ok    $1: $2"; else echo "FAIL  $1: wanted '$2', got '$got'"; fail=1; fi
}
toggle_page toggled-6x false ghost; toggles toggled-6x "EMEMEMEM label=Exit_focus_mode"
toggle_page panel-6x false panel;   toggles panel-6x "EMEMEMEM label=Exit_focus_mode"
toggle_page docs-refuses true ghost; toggles docs-refuses "EMEMEME label=none"
# The add-on's sign-in rule: Google's last sign-in hop to an account page (SetOSID; the lock
# allows that one address) goes to Docs' home page instead, before it loads. (Without a network
# the browser shows Docs' address in its error page; with one, Docs' sign-in, which names it.)
X=$T/ext; cp -r assets/paper-ext "$X"; sed -i 's/@@PORT@@/8099/g' "$X"/*.js "$X"/*.json
got=$(timeout 60 "$CHROME" --headless=new --no-sandbox --disable-gpu --user-data-dir="$T/prof" \
  --load-extension="$X" --disable-extensions-except="$X" --virtual-time-budget=8000 \
  --dump-dom "https://myaccount.google.com/accounts/SetOSID?authuser=0&continue=https://myaccount.google.com/" 2>/dev/null \
  | grep -oE 'docs\.google\.com(/|%2F)document(/|%2F)u(/|%2F)0' | head -n 1 || true)
if [[ -n $got ]]; then echo "ok    sign-in hop: sent to Docs' home page"
else echo "FAIL  sign-in hop: not sent to Docs' home page"; fail=1; fi
exit $fail

#!/bin/bash
# The look add-on's page script (assets/paper-ext/look.js) in a headless browser, on a page
# shaped like a Google Docs document: the paper look (its filter), focus mode (Docs' minimal
# editor address), the ghost button, focus mode switched from it, and focus mode giving up rather
# than hiding the writing. The page enforces Trusted Types like Google's signed-in pages: the
# add-on must not build anything from HTML text there.
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME=${CHROME:-$(command -v chromium || command -v chromium-browser || command -v google-chrome || true)}
[[ -n $CHROME ]] || { echo "SKIP: no browser"; exit 0; }
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
fail=0
page() {   # name, look, focus, (unused), editor height[, path: Docs' home page is /document/u/0/]
  cat > "$T/$1.html" <<HTML
<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
<script>
window.__haintHost = "docs.google.com";
window.__haintPath = "${6:-}" || (new URLSearchParams(location.search).get("rm") === "minimal" ? "/document/d/test/view" : "/document/d/test/edit");
// (A look "a>b": the first answer brings a, every later one b; "none": an answer without a look.)
let asks = 0; const looks = "$2".split(">").map((l) => l === "none" ? null : l);
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => cb(m.q === "look" ? { look: looks[Math.min(asks++, looks.length - 1)], focus: $3 } : { ok: true }) } };
</script><script src="$PWD/assets/paper-ext/look.js"></script></head>
<body><div id="docs-chrome" style="height:120px">menus</div>
<div id="docs-editor-container"><div id="docs-editor" style="height:$5"><div class="kix-appview-editor" style="height:300px">the page</div></div></div>
<a aria-label="Google apps" href="https://www.google.com/intl/en/about/products?tab=dh" role="button">apps</a>
<pre id="out"></pre>
<script>setTimeout(() => {
  const c = getComputedStyle(document.getElementById("docs-chrome")).display;
  const veil = !!document.getElementById("haint-paper") && [...document.querySelectorAll("style")].some((s) => s.textContent.includes("url(#haint-paper)"));
  const dark = !!document.getElementById("haint-dark") && [...document.querySelectorAll("style")].some((s) => s.textContent.includes("filter: url(#haint-dark)"));
  const button = !!document.querySelector("button.haint-ghost[aria-label]");
  const gray = false;
  const g = document.querySelector("button.haint-ghost");
  const label = g && g.isConnected ? g.dataset.state : "none";
  const min = new URLSearchParams(location.search).get("rm") === "minimal";
  const sc = document.querySelector(".kix-appview-editor");
  const pad = getComputedStyle(sc).paddingTop + "/" + sc.getBoundingClientRect().height;
  const grid = getComputedStyle(document.querySelector('[aria-label="Google apps"]')).display;
  document.getElementById("out").textContent = "RESULT min=" + min + " chrome=" + c + " veil=" + veil + (dark ? " dark=true" : "") + " button=" + button + " gray=" + gray + " state=" + label + " scroller=" + pad + " grid=" + grid;
}, 3500);</script></body></html>
HTML
}
run() {   # name, expected
  local got
  got=$("$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files \
    --virtual-time-budget=6000 --dump-dom "file://$T/$1.html" 2>/dev/null | grep -o 'RESULT min=[a-z]* chrome=[a-z][^<]*' | head -n 1 || true)
  if [[ $got == "RESULT $2" ]]; then echo "ok    $1: $2"; else echo "FAIL  $1: wanted '$2', got '$got'"; fail=1; fi
}
page paper-focus paper true false 600px;   run paper-focus "min=true chrome=none veil=true button=true gray=false state=focus scroller=0px/300 grid=none"
page old-haint haint true false 600px;     run old-haint "min=true chrome=none veil=true button=true gray=false state=focus scroller=0px/300 grid=none"
# Focus mode off: the ghost is there all the same, saying so (one setting, switched from any ghost: AQ).
page paper-regular paper false false 600px; run paper-regular "min=false chrome=block veil=true button=true gray=false state=off scroller=0px/300 grid=none"
page color-focus color true false 600px;   run color-focus "min=true chrome=none veil=false button=true gray=false state=focus scroller=0px/300 grid=none"
page dark-focus dark true false 600px;     run dark-focus "min=true chrome=none veil=false dark=true button=true gray=false state=focus scroller=0px/300 grid=none"
# An answer without a look (the panel not answering, right after an update) changes nothing:
# never Paper by default, never focus mode off (QA, 1.81.16: Paper on the first document after
# an update, with Dark set). And after Dark, such answers leave Dark on.
page no-look none true false 600px;        run no-look "min=false chrome=block veil=false button=false gray=false state=none scroller=0px/300 grid=inline"
page dark-then-none "dark>none" true false 600px; run dark-then-none "min=true chrome=none veil=false dark=true button=true gray=false state=focus scroller=0px/300 grid=none"
# (bg.js's answer without a look says focus off too: QA, 1.81.18.)
page dark-then-none-nofocus "dark>none" false false 600px; run dark-then-none-nofocus "min=false chrome=block veil=false dark=true button=true gray=false state=off scroller=0px/300 grid=none"
# (Focus mode given up on this page: the ghost stays, with the setting as it is.)
page writing-hidden paper true false "40px !important"; run writing-hidden "min=true chrome=block veil=true button=true gray=false state=focus scroller=0px/300 grid=none"
# Docs' home page: the ghost is there too (it sets whether documents open in focus mode).
page docs-home paper true false 600px /document/u/0/;   run docs-home "min=false chrome=block veil=true button=true gray=false state=focus scroller=0px/300 grid=none"
page docs-home-off paper false false 600px /document/u/0/; run docs-home-off "min=false chrome=block veil=true button=true gray=false state=off scroller=0px/300 grid=none"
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
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => cb(m.q === "look" ? { look: "paper", focus: true } : { ok: true }) } };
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
# Focus mode toggled six times in a row (the ghost button, a second or so apart; it writes the
# panel's setting, played here by sessionStorage's testFocus: AQ): every toggle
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
  sendMessage: (m, cb) => { if (m.q === "focus") sessionStorage.setItem("testFocus", m.on ? "1" : "0");
    cb(m.q === "look" || m.q === "focus" ? { ok: true, look: "paper", focus: sessionStorage.getItem("testFocus") !== "0" } : { ok: true }); } } };
</script><script src="$PWD/assets/paper-ext/look.js"></script></head>
<body><div id="docs-chrome" style="height:120px">menus</div>
<div id="docs-editor-container"><div id="docs-editor" style="height:600px"><div class="kix-appview-editor" style="height:300px">the page</div></div></div>
<pre id="out"></pre>
<script>
function report() {   // (also when a toggle left the page where it was: it wasn't applied)
  const g = document.querySelector("button.haint-ghost");
  document.getElementById("out").textContent = "TOGGLES " + JSON.parse(sessionStorage.getItem("testLog")).join("") + " state=" + (g && g.isConnected ? g.dataset.state : "none");
}
setTimeout(() => {
  const n = +(sessionStorage.getItem("testClicks") || 0), b = document.querySelector("button.haint-ghost");
  if (!$2 && n < 6 && (b || "$3" === "panel")) {
    sessionStorage.setItem("testClicks", n + 1);
    if ("$3" === "panel") sessionStorage.setItem("testFocus", sessionStorage.getItem("testFocus") === "0" ? "1" : "0");
    else { b.click(); document.querySelector(".haint-menu [data-item=focus]").click(); }   // the ghost's menu: Focus mode
    setTimeout(report, 5000); return;
  }
  report();
}, 1200);</script></body></html>
HTML
}
toggles() {   # name, expected
  local got
  got=$(timeout 90 "$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files \
    --virtual-time-budget=40000 --dump-dom "file://$T/$1.html" 2>/dev/null | grep -oE 'TOGGLES [EM]+ state=[a-z]+' | head -n 1 || true)
  if [[ $got == "TOGGLES $2" ]]; then echo "ok    $1: $2"; else echo "FAIL  $1: wanted '$2', got '$got'"; fail=1; fi
}
toggle_page toggled-6x false ghost; toggles toggled-6x "EMEMEMEM state=focus"
toggle_page panel-6x false panel;   toggles panel-6x "EMEMEMEM state=focus"
toggle_page docs-refuses true ghost; toggles docs-refuses "EMEMEME state=focus"
# Focus turned on with a document open, told twice in one moment (the panel's note and a check):
# one hop, counted once (QA, AY on 1.81.30: the 11"'s journal showed the first hop aborted by a
# second). 2.26 hopped twice: two marks in haintHops.
twice_page() {   # name
  cat > "$T/$1.html" <<HTML
<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
<script>
const minimal = new URLSearchParams(location.search).get("rm") === "minimal";
window.__haintHost = "docs.google.com"; window.__haintPath = minimal ? "/document/d/test/view" : "/document/d/test/edit";
const log = JSON.parse(sessionStorage.getItem("testLog") || "[]"); log.push(minimal ? "M" : "E");
sessionStorage.setItem("testLog", JSON.stringify(log));
let heard = null;
window.chrome = { runtime: { lastError: null, getURL: (p) => p, onMessage: { addListener: (f) => { heard = f; } },
  sendMessage: (m, cb) => cb && cb(m.q === "look" ? { look: "paper", focus: sessionStorage.getItem("testFocus") === "1" } : { ok: true }) } };
</script><script src="$PWD/assets/paper-ext/look.js"></script></head>
<body><div id="docs-chrome" style="height:120px">menus</div>
<div id="docs-editor-container"><div id="docs-editor" style="height:600px"><div class="kix-appview-editor" style="height:300px">the page</div></div></div>
<pre id="out"></pre>
<script>
if (!minimal) setTimeout(() => { sessionStorage.setItem("testFocus", "1"); heard({ q: "look-changed" }); heard({ q: "look-changed" }); }, 1200);
setTimeout(() => { document.getElementById("out").textContent = "TWICE " + log.join("") + " hops=" + JSON.parse(sessionStorage.getItem("haintHops") || "[]").length; }, 1500);
</script></body></html>
HTML
}
twice_page twice
got=$(timeout 90 "$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files \
  --virtual-time-budget=8000 --dump-dom "file://$T/twice.html" 2>/dev/null | grep -oE 'TWICE [EM]+ hops=[0-9]+' | head -n 1 || true)
if [[ $got == "TWICE EM hops=1" ]]; then echo "ok    twice: EM hops=1"; else echo "FAIL  twice: wanted 'EM hops=1', got '$got'"; fail=1; fi
# The ghost's menu: Focus mode (a switch, on), all documents (Docs' home, this account's),
# the other writing apps; switching asks the panel; Escape closes it; the hover label says
# what's in it. On Docs' home page: no "All documents". Keys: the arrows move through it.
menu_page() {   # name, path
  cat > "$T/$1.html" <<HTML
<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
<script>
window.__haintHost = "docs.google.com"; window.__haintPath = "$2";
window.__sent = [];
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => { window.__sent.push(m.q + (m.app ? ":" + m.app : ""));
    cb(m.q === "look" ? { look: "paper", focus: true }
      : m.q === "apps" ? { apps: [{ id: "docs", label: "Docs" }, { id: "word", label: "Word" }, { id: "writer", label: "Writer" }] } : { ok: true }); } } };
</script><script src="$PWD/assets/paper-ext/look.js"></script></head>
<body><div id="docs-editor-container"><div id="docs-editor" style="height:600px"><div class="kix-appview-editor" style="height:300px">the page</div></div></div>
<pre id="out"></pre>
<script>setTimeout(() => {
  const g = document.querySelector("button.haint-ghost");
  g.click();
  const m = document.querySelector(".haint-menu");
  const items = [...m.querySelectorAll(".haint-menu-item")].map((b) => b.dataset.item).join(",");
  const f = m.querySelector("[data-item=focus]"), home = m.querySelector("[data-item=home]");
  const expanded = g.getAttribute("aria-expanded");
  g.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
  m.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
  const second = document.activeElement && document.activeElement.dataset.item;
  m.querySelector("[data-item=switch-word]").click();
  const closed = !document.querySelector(".haint-menu");
  g.click();
  document.querySelector(".haint-menu").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  const esc = !document.querySelector(".haint-menu") && g.getAttribute("aria-expanded") === "false";
  const says = g.querySelector(".haint-ghost-label").textContent.replace(/&/g, "and").replace(/ /g, "_");
  document.getElementById("out").textContent = "MENU items=" + items + " checked=" + f.getAttribute("aria-checked") + " expanded=" + expanded
    + " home=" + (home ? home.dataset.href : "none") + " second=" + second + " sent=" + window.__sent.filter((x) => x.startsWith("switch")).join("+")
    + " closed=" + closed + " esc=" + esc + " says=" + says;
}, 2500);</script></body></html>
HTML
}
menu_run() {   # name, expected[, more of the address's query]
  local got
  got=$("$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files \
    --virtual-time-budget=6000 --dump-dom "file://$T/$1.html?rm=minimal${3:-}" 2>/dev/null | grep -oE 'MENU items=[a-z,-]+ [^<]*' | head -n 1 || true)
  if [[ $got == "MENU $2" ]]; then echo "ok    $1: $2"; else echo "FAIL  $1: wanted '$2', got '$got'"; fail=1; fi
}
menu_page menu-doc /document/u/1/d/test/view
menu_run menu-doc "items=focus,home,switch-word,switch-writer checked=true expanded=true home=https://docs.google.com/document/u/1/ second=home sent=switch:word closed=true esc=true says=Toolbar,_documents_and_apps"
# A document opened with ?authuser=2 (no /u/2/ in its address): that account's home.
menu_page menu-authuser /document/d/test/view
menu_run menu-authuser "items=focus,home,switch-word,switch-writer checked=true expanded=true home=https://docs.google.com/document/u/2/ second=home sent=switch:word closed=true esc=true says=Toolbar,_documents_and_apps" "&authuser=2"
menu_page menu-home /document/u/0/
menu_run menu-home "items=focus,switch-word,switch-writer checked=true expanded=true home=none second=switch-word sent=switch:word closed=true esc=true says=Focus_mode_and_apps"

# One focus mode everywhere (Austin, AQ on 1.81.29): a ghost's Focus mode writes the panel's setting
# (bg.js: {q: "focus"}), never a state of the page's own; the ghost shows on and off; its open
# menu's row follows the setting when the panel (or another app) changes it. Docs' home page and
# Word's (no hop on either; Docs documents: docs-open-test.py). 2.25 kept it per tab (sessionStorage
# haintToolbar on Docs, bg.js's toolbarShown on Word): no {q: "focus"} was sent.
one_page() {   # name, host, path
  cat > "$T/$1.html" <<HTML
<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
<script>
window.__haintHost = "$2"; window.__haintPath = "$3";
let focus = true, heard = null; const sent = [];
window.chrome = { runtime: { lastError: null, getURL: (p) => p, onMessage: { addListener: (f) => { heard = f; } },
  sendMessage: (m, cb) => { if (m.q === "focus") { sent.push("focus:" + m.on); focus = m.on; }
    cb && cb(m.q === "look" || m.q === "focus" ? { ok: true, look: "paper", focus } : m.q === "apps" ? { apps: [] } : { ok: true }); } } };
</script><script src="${LOOKJS:-$PWD/assets/paper-ext/look.js}"></script></head>
<body><div id="docs-editor-container"><div id="docs-editor" style="height:600px"><div class="kix-appview-editor" style="height:300px">the page</div></div></div>
<pre id="out"></pre>
<script>setTimeout(() => {
  const g = document.querySelector("button.haint-ghost"), row = () => document.querySelector(".haint-menu [data-item=focus]");
  const hint = () => row().querySelector(".haint-menu-hint").textContent.replace(/ /g, "_");
  g.click(); const before = row().getAttribute("aria-checked"), hints = [hint()];
  row().click();
  setTimeout(() => {
    const off = g.dataset.state; g.click(); const offRow = row().getAttribute("aria-checked"); hints.push(hint());
    focus = true; if (heard) heard({ q: "look-changed" });      // the panel turns it on again
    setTimeout(() => {
      document.getElementById("out").textContent = "ONE sent=" + sent.join("+") + " before=" + before + " ghost=" + off
        + " row=" + offRow + " follows=" + row().getAttribute("aria-checked") + " ghost=" + g.dataset.state + " hints=" + hints.concat(hint()).join("/");
    }, 500);
  }, 500);
}, 2500);</script></body></html>
HTML
}
one_run() {   # name, expected
  local got
  got=$("$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files \
    --virtual-time-budget=6000 --dump-dom "file://$T/$1.html" 2>/dev/null | grep -oE 'ONE sent=[^<]*' | head -n 1 || true)
  if [[ $got == "ONE $2" ]]; then echo "ok    $1: $2"; else echo "FAIL  $1: wanted '$2', got '$got'"; fail=1; fi
}
one_page one-docs-home docs.google.com /document/u/0/
# (The row's hint says what the setting does: on Docs' home page, off, "Documents open with menus": QA, AX.)
one_run one-docs-home "sent=focus:false before=true ghost=off row=false follows=true ghost=focus hints=Just_the_page,_no_menus/Documents_open_with_menus/Just_the_page,_no_menus"
one_page one-word word.cloud.microsoft /
one_run one-word "sent=focus:false before=true ghost=off row=false follows=true ghost=focus hints=Just_the_page/Ribbon_showing/Just_the_page"

# The first-run tour: the first time focus mode is on in a document, three cards over the
# ghost (the second rings it), then the panel is told it was seen (it says "tour": "seen"
# after that, for every app); not at all once seen, or when an app's own storage says an
# earlier version showed it (then the panel is told).
tour_page() {   # name, the panel's tour state (new/seen), the app's own storage (done/empty)
  cat > "$T/$1.html" <<HTML
<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
<script>
window.__haintHost = "docs.google.com"; window.__haintPath = "/document/d/test/view";
window.__sent = [];
const store = "$3" === "done" ? { haintTour: "done" } : {};
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => { window.__sent.push(m.q); cb && cb(m.q === "look" ? { look: "paper", focus: true, tour: "$2" } : { ok: true }); } },
  storage: { local: { get: (k, cb) => cb({ [k]: store[k] }), set: (o) => Object.assign(store, o) } } };
</script><script src="$PWD/assets/paper-ext/look.js"></script></head>
<body><div id="docs-editor-container"><div id="docs-editor" style="height:600px"><div class="kix-appview-editor" style="height:300px">the page</div></div></div>
<pre id="out"></pre>
<script>setTimeout(() => {
  const t = document.querySelector(".haint-tour"), g = document.querySelector("button.haint-ghost");
  const told = () => window.__sent.includes("tour-seen") ? "yes" : "no";
  if (!t) { document.getElementById("out").textContent = "TOUR none told=" + told(); return; }
  const seen = [t.dataset.step + ":" + t.querySelector(".haint-tour-title").textContent.replace(/ /g, "_")];
  t.querySelector(".haint-tour-next").click();
  const ring = g.style.boxShadow.includes("127, 182, 187");
  seen.push(t.dataset.step + ":" + t.querySelector(".haint-tour-title").textContent.replace(/ /g, "_"));
  t.querySelector(".haint-tour-next").click();
  seen.push(t.dataset.step + ":" + t.querySelector(".haint-tour-next").textContent.replace(/ /g, "_"));
  t.querySelector(".haint-tour-next").click();
  document.getElementById("out").textContent = "TOUR " + seen.join(",") + " ring=" + ring + " gone=" + !document.querySelector(".haint-tour") + " told=" + told();
}, 4000);</script></body></html>
HTML
}
tour_run() {   # name, expected
  local got
  got=$("$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files \
    --virtual-time-budget=7000 --dump-dom "file://$T/$1.html?rm=minimal" 2>/dev/null | grep -oE 'TOUR [a-z0-9:_,A-Z]+ [^<]*' | head -n 1 || true)
  if [[ $got == "TOUR $2" ]]; then echo "ok    $1: $2"; else echo "FAIL  $1: wanted '$2', got '$got'"; fail=1; fi
}
tour_page tour-first new empty;   tour_run tour-first "1:Just_your_page,2:The_ghost_is_your_way_back,3:Got_it ring=true gone=true told=yes"
tour_page tour-seen seen empty;   tour_run tour-seen "none told=no"
tour_page tour-before new "done";   tour_run tour-before "none told=yes"

# Word's page holds the app in a big frame: the page filters everything but the frame, and in
# Dark the elements holding it take the color white turns into, so no white band shows where
# the frame doesn't reach (QA, 1.81.6). In Paper they're left alone (Paper keeps white white).
frame_page() {   # name, look
  cat > "$T/$1.html" <<HTML
<!doctype html><html><head><script>
window.__haintHost = "word.cloud.microsoft"; window.__haintPath = "/";
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => cb(m.q === "look" ? { look: "$2", focus: false } : { ok: true }) } };
</script><script src="$PWD/assets/paper-ext/look.js"></script></head>
<body style="margin:0;background:#fff"><div id="bar" style="height:40px">Word</div>
<div id="holder" style="background:#fff;height:700px"><iframe id="app" src="about:blank" style="width:800px;height:500px;border:0"></iframe></div>
<pre id="out"></pre>
<script>setTimeout(() => {
  const bg = (id) => getComputedStyle(document.getElementById(id)).backgroundColor.replace(/ /g, "");
  const f = (id) => getComputedStyle(document.getElementById(id)).filter.split("(")[0];
  document.getElementById("out").textContent = "FRAME holder=" + bg("holder") + " body=" + getComputedStyle(document.body).backgroundColor.replace(/ /g, "") + " bar=" + f("bar") + " app=" + f("app");
}, 3500);</script></body></html>
HTML
}
frame_run() {
  local got
  got=$("$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files \
    --virtual-time-budget=6000 --dump-dom "file://$T/$1.html" 2>/dev/null | grep -oE 'FRAME [^<]*' | head -n 1 || true)
  if [[ $got == "FRAME $2" ]]; then echo "ok    $1: $2"; else echo "FAIL  $1: wanted '$2', got '$got'"; fail=1; fi
}
frame_page frame-dark dark;   frame_run frame-dark "holder=rgb(31,31,31) body=rgb(31,31,31) bar=url app=none"

# No AI (1.81.12): Gemini's places in Docs and Copilot's in Word put away, in any look, while
# the page, other buttons and the writer's own words that say "Gemini" (a tab's name, a
# spelling suggestion: QA, 1.81.12) stay.
noai_page() {   # name, host, path, look
  cat > "$T/$1.html" <<HTML
<!doctype html><html><head><script>
window.__haintHost = "$2"; window.__haintPath = "$3";
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => cb(m.q === "look" ? { look: "$4", focus: false } : { ok: true }) } };
</script><script src="$PWD/assets/paper-ext/look.js"></script></head>
<body><div id="docs-editor-container"><div id="docs-editor" style="height:600px"><div class="kix-appview-editor" style="height:300px">the page</div></div></div>
<div id="docs-sidekick-button-container">Gemini</div><div role="toolbar"><button aria-label="Ask Gemini">sparkle</button></div>
<div role="tablist"><div role="tab" aria-label="Gemini notes">a tab the writer named</div></div>
<div role="menu"><div role="menuitem" aria-label="Gemini">a spelling suggestion</div></div>
<div class="WithHideTransition kixWizBarkickWrapper">Write with Gemini</div>
<div id="CopilotDABContainer">Copilot</div><div><div><div id="CopilotChat-group">Copilot</div></div></div>
<button aria-label="Bold">B</button><pre id="out"></pre>
<script>setTimeout(() => {
  const shown = (e) => !!e && e.getClientRects().length > 0;
  const q = (s) => document.querySelector(s);
  const r = [["gemini", shown(q("#docs-sidekick-button-container")) || shown(q("[aria-label='Ask Gemini']")) || shown(q(".kixWizBarkickWrapper"))],
             ["copilot", shown(q("#CopilotDABContainer")) || shown(q("#CopilotChat-group"))],
             ["bold", shown(q("[aria-label=Bold]"))], ["page", shown(q(".kix-appview-editor"))],
             ["words", shown(q("[role=tab][aria-label='Gemini notes']")) && shown(q("[role=menuitem][aria-label=Gemini]"))]];
  document.getElementById("out").textContent = "NOAI " + r.map(([k, v]) => k + "=" + (v ? "shown" : "hidden")).join(" ");
}, 3500);</script></body></html>
HTML
}
noai_run() {
  local got
  got=$("$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files \
    --virtual-time-budget=6000 --dump-dom "file://$T/$1.html" 2>/dev/null | grep -oE 'NOAI [^<]*' | head -n 1 || true)
  if [[ $got == "NOAI $2" ]]; then echo "ok    $1: $2"; else echo "FAIL  $1: wanted '$2', got '$got'"; fail=1; fi
}
noai_page noai-docs docs.google.com /document/d/x/edit paper
noai_run noai-docs "gemini=hidden copilot=shown bold=shown page=shown words=shown"
noai_page noai-docs-dark docs.google.com /document/d/x/edit dark
noai_run noai-docs-dark "gemini=hidden copilot=shown bold=shown page=shown words=shown"
noai_page noai-word usc-word-edit.officeapps.live.com /we/wordeditorframe.aspx paper
noai_run noai-word "gemini=shown copilot=hidden bold=shown page=shown words=shown"
frame_page frame-paper paper; frame_run frame-paper "holder=rgb(255,255,255) body=rgb(255,255,255) bar=url app=none"

# Docs' document page takes the look in parts (report #1, 1.81.14), never as one filter on html.
# A filter makes its element the containing block and stacking context of what's inside (QA,
# 1.81.14): pop-ups in Docs' empty static wrappers stay where the window puts them (the wrapper
# hands the look to its children), a pop-up hanging below Docs' title bar stays above the page
# (#docs-chrome lifted), and a big frame Docs adds later (Share, a picker) is filtered with its
# part, not handled as Word's frame (QA, 1.81.14). In focus mode the desk is the look's (Dark's
# was light: QA). LOOKJS picks another add-on script (the control: git show HEAD~1:...).
parts_page() {   # name, look, focus[, late: the writing area empty at first, filled 0.5 s later][, cover: a part over the toolbar]
  cat > "$T/$1.html" <<HTML
<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
<script>
window.__haintHost = "docs.google.com";
window.__haintPath = new URLSearchParams(location.search).get("rm") === "minimal" ? "/document/d/test/view" : "/document/d/test/edit";
window.__sent = [];
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => { window.__sent.push(m); cb(m.q === "look" ? { look: "$2", focus: $3 } : { ok: true }); } } };
</script><script src="${LOOKJS:-$PWD/assets/paper-ext/look.js}"></script></head>
<body style="margin:0"><div id="docs-chrome" style="height:60px;background:#fff">menus <div role="toolbar" style="display:inline-block;width:600px;height:30px">tools</div>
  <div id="bubble" style="position:absolute;top:50px;left:100px;width:200px;height:120px;z-index:991;background:#fff">bubble</div></div>
<div id="docs-palettes" style="position:static"><div id="palette" style="position:absolute;top:200px;left:400px;width:150px;height:100px;background:#fff">palette</div>
  <div id="snack" style="position:fixed;bottom:20px;left:20px;width:200px;height:40px;background:#fff">snackbar</div></div>
<div id="docs-editor-container" style="background:#eee"></div>
<pre id="out"></pre>
<script>
function editor() { const c = document.getElementById("docs-editor-container"), e = document.createElement("div"); e.id = "docs-editor"; e.style.height = "560px";
  const k = document.createElement("div"); k.className = "kix-appview-editor"; k.style.height = "300px"; e.appendChild(k); c.appendChild(e); }
if ("${4:-false}" === "true") setTimeout(editor, 500); else editor();
if ("${5:-false}" === "true") { const v = document.createElement("div"); v.id = "cover"; v.style.cssText = "position:absolute;top:0;left:200px;width:900px;height:60px;z-index:5"; document.body.appendChild(v); }
setTimeout(() => { const w = document.createElement("div"); w.id = "share"; w.style.cssText = "position:fixed;top:100px;left:300px";
  const f = document.createElement("iframe"); f.style.cssText = "width:400px;height:400px;border:0"; w.appendChild(f); document.body.appendChild(w); }, 500);
setTimeout(() => {
  const r = (id) => document.getElementById(id).getBoundingClientRect();
  const flt = (el) => getComputedStyle(el).filter.startsWith("url") ? "look" : "none";
  const hit = (id) => { const b = r(id); if (!b.width) return "hidden";   // focus mode puts the title bar away
    const e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height - 10); return e && e.id === id ? "top" : "under"; };
  const p = r("palette"), s = r("snack");
  document.getElementById("out").textContent = "PARTS html=" + flt(document.documentElement) + " editor=" + flt(document.getElementById("docs-editor-container"))
    + " palette=" + Math.round(p.left) + "," + Math.round(p.top) + " snack-bottom=" + Math.round(innerHeight - s.bottom)
    + " bubble=" + hit("bubble") + " share=" + flt(document.getElementById("share"))
    + " desk=" + getComputedStyle(document.body).backgroundColor.replace(/ /g, "")
    + " snap=" + ((window.__sent.find((m) => m.q === "layout") || {}).snap ? "covered:" + window.__sent.find((m) => m.q === "layout").snap.covered : "none");
}, 3500);</script></body></html>
HTML
}
parts_run() {   # name, expected (focus mode opens Docs' minimal editor: ?rm=minimal)
  local got q=""
  [[ $1 == *focus* ]] && q="?rm=minimal"
  got=$("$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files --window-size=1200,800 \
    --virtual-time-budget=6000 --dump-dom "file://$T/$1.html$q" 2>/dev/null | grep -oE 'PARTS [^<]*' | head -n 1 || true)
  if [[ $got == "PARTS $2" ]]; then echo "ok    $1: $2"; else echo "FAIL  $1: wanted '$2', got '$got'"; fail=1; fi
}
parts_page parts-paper paper false; parts_run parts-paper "html=none editor=look palette=400,200 snack-bottom=20 bubble=top share=look desk=rgb(255,255,255) snap=covered:false"
parts_page parts-dark dark false;   parts_run parts-dark "html=none editor=look palette=400,200 snack-bottom=20 bubble=top share=look desk=rgb(31,31,31) snap=covered:false"
parts_page parts-dark-focus dark true;   parts_run parts-dark-focus "html=none editor=look palette=400,200 snack-bottom=20 bubble=hidden share=look desk=rgb(52,52,52) snap=covered:null"
parts_page parts-paper-focus paper true; parts_run parts-paper-focus "html=none editor=look palette=400,200 snack-bottom=20 bubble=hidden share=look desk=rgb(227,227,227) snap=covered:null"
parts_page parts-color-focus color true; parts_run parts-color-focus "html=none editor=none palette=400,200 snack-bottom=20 bubble=hidden share=none desk=rgb(227,224,218) snap=covered:null"
# CI, 1.81.15: Docs' writing area was empty for a moment as it loaded, was taken for a wrapper,
# and stayed unfiltered (bright in Dark): wrappers are checked again each time.
parts_page parts-dark-late dark false true;   parts_run parts-dark-late "html=none editor=look palette=400,200 snack-bottom=20 bubble=top share=look desk=rgb(31,31,31) snap=covered:false"
# The layout snapshot says when something lies over the toolbar.
parts_page parts-color-cover color false false true; parts_run parts-color-cover "html=none editor=none palette=400,200 snack-bottom=20 bubble=top share=none desk=rgba(0,0,0,0) snap=covered:true"

# Dark applied twice (reports #2, #3, #5, #8; QA, 1.81.18): opened from Docs' home page, Docs'
# writing area is two empty wrappers at the first pass (body > #docs-editor-container >
# #docs-editor), filled 0–300 ms later. Both were marked; filled, only the outer one lost its
# mark, so the outer part and the inner one's children both took the filter: the page came out
# #bbbbbb with #3f3f3f text in Dark. Each delay: the page is Dark's white (#1f1f1f on screen) and
# no filtered element sits under a filtered ancestor.
nested_page() {   # name, delay in ms before the writing area fills (-1: there at the start)
  cat > "$T/$1.html" <<HTML
<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
<script>
window.__haintHost = "docs.google.com"; window.__haintPath = "/document/d/test/edit";
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => cb(m.q === "look" ? { look: "dark", focus: false } : { ok: true }) } };
</script><script src="${LOOKJS:-$PWD/assets/paper-ext/look.js}"></script></head>
<body style="margin:0"><div id="docs-chrome" style="height:60px;background:#fff">menus</div>
<div id="docs-editor-container"><div id="docs-editor"></div></div>
<pre id="out" style="position:absolute;top:700px"></pre>
<script>
function fill() { const k = document.createElement("div"); k.className = "kix-appview-editor";
  k.style.cssText = "height:400px;background:#ffffff;color:#000"; k.textContent = "the page";
  document.getElementById("docs-editor").appendChild(k); }
if ($2 < 0) fill(); else setTimeout(fill, $2);
setTimeout(() => {
  const on = (e) => getComputedStyle(e).filter !== "none";
  let doubled = 0;
  for (const e of document.body.querySelectorAll("*")) if (on(e)) for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (on(a)) { doubled++; break; }
  document.getElementById("out").textContent = "NESTED editor=" + (on(document.getElementById("docs-editor-container")) ? "look" : "none") + " doubled=" + doubled;
}, 3000);</script></body></html>
HTML
}
nested_run() {   # name, expected
  local got px
  got=$("$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files --window-size=800,800 \
    --virtual-time-budget=5000 --dump-dom "file://$T/$1.html" 2>/dev/null | grep -oE 'NESTED [^<]*' | head -n 1 || true)
  "$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files --window-size=800,800 \
    --virtual-time-budget=5000 --screenshot="$T/$1.png" "file://$T/$1.html" >/dev/null 2>&1 || true
  px=$(python3 -I tests/png-pixel.py "$T/$1.png" 700 300 2>/dev/null || echo none)
  [[ -s $T/$1.png ]] || px=no-screenshot
  got="$got page=$px"
  if [[ $got == "NESTED $2" ]]; then echo "ok    $1: $2"; else echo "FAIL  $1: wanted '$2', got '$got'"; fail=1; fi
}
for d in -1 0 300 1500; do
  nested_page "nested-dark-${d#-}" "$d"; nested_run "nested-dark-${d#-}" "editor=look doubled=0 page=#1f1f1f"
done

# Once the writing area has filled, its own changes don't make the add-on look at the page again
# (QA, 1.81.20): 2.16 kept watching the wrappers it had marked on its first pass, so after the
# fill each of Docs' changes inside the writing area ran a pass over body, each forcing a layout
# (54 layouts on 50 changes; 4 on 2.14). The page: the writing area empty at first, filled at
# 300 ms, then 50 changes inside it, one every 20 ms; layouts counted from just before them to
# 2.7 s (the add-on's own two-second check is one pass: one or two layouts).
busy_page() {   # name
  cat > "$T/$1.html" <<HTML
<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
<script>
window.__haintHost = "docs.google.com"; window.__haintPath = "/document/d/test/edit";
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => cb(m.q === "look" ? { look: "dark", focus: false } : { ok: true }) } };
let layouts = 0, counting = false;
const gbcr = Element.prototype.getBoundingClientRect;
Element.prototype.getBoundingClientRect = function () { if (counting) layouts++; return gbcr.call(this); };
</script><script src="${LOOKJS:-$PWD/assets/paper-ext/look.js}"></script></head>
<body style="margin:0"><div id="docs-chrome" style="height:60px;background:#fff">menus</div>
<div id="docs-editor-container"><div id="docs-editor"></div></div>
<pre id="out" style="position:absolute;top:700px"></pre>
<script>
setTimeout(() => { const k = document.createElement("div"); k.className = "kix-appview-editor";
  k.style.cssText = "height:400px;background:#ffffff;color:#000"; document.getElementById("docs-editor").appendChild(k); }, 300);
setTimeout(() => { counting = true; let n = 0;
  const t = setInterval(() => { const l = document.createElement("p"); l.textContent = "line " + n;
    document.getElementById("docs-editor").appendChild(l); if (++n >= 50) clearInterval(t); }, 20); }, 900);
setTimeout(() => { counting = false; }, 2700);   // (before the page's 3-second layout snapshot)
setTimeout(() => {
  const on = (e) => getComputedStyle(e).filter !== "none";
  document.getElementById("out").textContent = "BUSY editor=" + (on(document.getElementById("docs-editor-container")) ? "look" : "none")
    + " layouts=" + (layouts <= 5 ? "few" : layouts); }, 3000);</script></body></html>
HTML
}
busy_run() {   # name, expected
  local got
  got=$("$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files --window-size=800,800 \
    --virtual-time-budget=5000 --dump-dom "file://$T/$1.html" 2>/dev/null | grep -oE 'BUSY [^<]*' | head -n 1 || true)
  if [[ $got == "BUSY $2" ]]; then echo "ok    $1: $2"; else echo "FAIL  $1: wanted '$2', got '$got'"; fail=1; fi
}
busy_page busy-writing; busy_run busy-writing "editor=look layouts=few"

# The look's colour from the first frame (QA, 1.81.20: one white frame opening a document from
# Docs' home page in Dark, filmed on the 11"). bg.js registers pre/<look>.css, which Chrome puts
# in before the page is built: html and body in the look's colour until look.js's look is in
# (answer held back 1 s here), then it steps aside. On a page under one filter (Docs' home page)
# a colour left on would be filtered again: #1f1f1f comes out light grey (#bdbdbd).
pre_page() {   # name, path, pre-paint file ("" for none), focus
  cat > "$T/$1.html" <<HTML
<!doctype html><html style="background:#ffffff"><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
${3:+<link rel="stylesheet" href="$PWD/assets/paper-ext/pre/$3">}
<script>
window.__haintHost = "docs.google.com";
window.__haintPath = new URLSearchParams(location.search).get("rm") === "minimal" ? "/document/d/test/view" : "$2";
// The /edit page the minimal editor replaces: what it showed as it went.
addEventListener("pagehide", () => { try { sessionStorage.setItem("left", getComputedStyle(document.documentElement).backgroundColor
  + "/" + document.documentElement.getAttribute("data-haint-look")); } catch (e) {} });
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => setTimeout(() => cb(m.q === "look" ? { look: "dark", focus: $4 } : { ok: true }), 1000) } };
</script><script src="${LOOKJS:-$PWD/assets/paper-ext/look.js}"></script></head>
<body style="margin:0;background:#ffffff"><div id="docs-editor" style="height:300px"></div><pre id="out" style="position:absolute;top:700px"></pre>
<script>
const bg = () => getComputedStyle(document.documentElement).backgroundColor + "," + getComputedStyle(document.body).backgroundColor;
let before = ""; setTimeout(() => { before = bg(); }, 300);
setTimeout(() => { let left = "none"; try { left = sessionStorage.getItem("left") || "none"; } catch (e) {}
  document.getElementById("out").textContent = "PRE before=" + before.replace(/ /g, "") + " left=" + left.replace(/ /g, ""); }, 3000);
</script></body></html>
HTML
}
pre_run() {   # name, expected
  local got px
  got=$("$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files --window-size=800,800 \
    --virtual-time-budget=6000 --dump-dom "file://$T/$1.html" 2>/dev/null | grep -oE 'PRE [^<]*' | head -n 1 || true)
  "$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files --window-size=800,800 \
    --virtual-time-budget=6000 --screenshot="$T/$1.png" "file://$T/$1.html" >/dev/null 2>&1 || true
  px=$(python3 -I tests/png-pixel.py "$T/$1.png" 400 500 2>/dev/null || echo none)
  got="$got page=$px"
  if [[ $got == "PRE $2" ]]; then echo "ok    $1: $2"; else echo "FAIL  $1: wanted '$2', got '$got'"; fail=1; fi
}
pre_page pre-home /document/u/0/ dark.css false
pre_run pre-home "before=rgb(31,31,31),rgb(31,31,31) left=none page=#1f1f1f"
# Focus mode on: Docs' /edit page goes to the minimal editor as the look arrives. 2.16 left it
# white as it went (no pre-paint file here: look.js alone): now the desk's colour.
pre_page pre-hop /document/d/test/edit "" true
# ("before" is the minimal page's own, without a pre-paint file: its white.)
pre_run pre-hop "before=rgb(255,255,255),rgb(255,255,255) left=rgb(52,52,52)/dark page=#343434"

# Focus mode on, with bg.js's pre-paint desk file (pre/<look>-desk.css), the page's colour has one
# owner at a time and never steps away from the desk (QA, T, 1.81.22): 2.18's look style put the
# look's white on html and body, and only focus mode's style (which waits for #docs-editor) the
# desk: the minimal editor went desk → white → desk. html's colour is sampled every frame (steps:
# each change) and at 300 ms, just after the look's answer (1 s), and after #docs-editor appears.
# The page left behind by a hop keeps its look, in the colour the next page starts in: QA's U (the
# minimal editor hopped to /edit with no look in: Docs drew unfiltered; focus off now, since the
# toolbar per tab went in AQ), and the hop in from a drawn /edit page (2.18's hold() swapped the
# look for the colour alone). The panel's focus setting is played by sessionStorage's testFocus.
desk_page() {   # name, look, focus at the start ("1" or "0"), ms before #docs-editor appears, ms to the ghost's press (0: none)
  cat > "$T/$1.html" <<HTML
<!doctype html><html style="background:#ffffff"><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
<link rel="stylesheet" href="$PWD/assets/paper-ext/pre/$2-desk.css">
<script>
window.__haintHost = "docs.google.com";
const minimal = new URLSearchParams(location.search).get("rm") === "minimal";
window.__haintPath = minimal ? "/document/d/test/view" : "/document/d/test/edit";
try { if (!sessionStorage.getItem("init")) { sessionStorage.setItem("init", "1"); sessionStorage.setItem("testFocus", "$3"); } } catch (e) {}
const focus = () => sessionStorage.getItem("testFocus") !== "0";
const bg = () => getComputedStyle(document.documentElement).backgroundColor.replace(/ /g, "");
// (Each frame, and every 5 ms too: under virtual time a page reached by a hop gets no frames.)
const steps = [], step = () => { const c = bg(); if (steps[steps.length - 1] !== c) steps.push(c); };
(function f() { step(); requestAnimationFrame(f); })(); setInterval(step, 5);
addEventListener("pagehide", () => { try { const c = document.getElementById("docs-editor-container");
  sessionStorage.setItem("left", (minimal ? "M:" : "E:") + bg() + "/" + document.documentElement.getAttribute("data-haint-look")
    + "/" + (c && getComputedStyle(c).filter.startsWith("url") ? "look" : "none")); } catch (e) {} });
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => { if (m.q === "focus") { sessionStorage.setItem("testFocus", m.on ? "1" : "0"); return cb({ ok: true, look: "$2", focus: focus() }); }
    setTimeout(() => cb(m.q === "look" ? { look: "$2", focus: focus() } : { ok: true }), 1000); } } };
</script><script src="${LOOKJS:-$PWD/assets/paper-ext/look.js}"></script></head>
<body style="margin:0;background:#ffffff"><div id="docs-editor-container"></div><pre id="out" style="position:absolute;top:700px"></pre>
<script>
function editor() { const e = document.createElement("div"); e.id = "docs-editor"; e.style.height = "300px";
  const k = document.createElement("div"); k.className = "kix-appview-editor"; k.style.cssText = "height:200px;background:#fff"; e.appendChild(k);
  document.getElementById("docs-editor-container").appendChild(e); }
const at = {}; setTimeout(() => { at.s300 = bg(); }, 300); setTimeout(() => { at.answer = bg(); }, 1050);
setTimeout(editor, $4); setTimeout(() => { at.editor = bg(); }, $4 + 2500);
// Docs' writing area just after Docs draws it, before the add-on's next check (1.81.23's film:
// Docs' own grey there until focus mode's style came in). The desk as styled: #e3e0da before the
// filter (look in), the look's desk unfiltered (pre-paint file, before the look is in).
setTimeout(() => { at.kix = getComputedStyle(document.querySelector(".kix-appview-editor")).backgroundColor.replace(/ /g, ""); }, $4 + 100);
if ($5 > 0 && !minimal) setTimeout(() => { const b = document.querySelector("button.haint-ghost");
  if (b) { b.click(); const f = document.querySelector(".haint-menu [data-item=focus]"); f && f.click(); } }, $5);
setTimeout(() => { let left = "none"; try { left = sessionStorage.getItem("left") || "none"; } catch (e) {}
  document.getElementById("out").textContent = "DESK " + (minimal ? "M" : "E") + " s300=" + at.s300 + " answer=" + at.answer
    + " editor=" + at.editor + " kix=" + at.kix + " steps=" + steps.join(">") + " left=" + left; }, $4 + 2600);
</script></body></html>
HTML
}
desk_run() {   # name, query, expected
  local got
  got=$(timeout 90 "$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files --window-size=800,800 \
    --virtual-time-budget=12000 --dump-dom "file://$T/$1.html$2" 2>/dev/null | sed 's/&gt;/>/g' | grep -oE 'DESK [^<]*' | head -n 1 || true)
  if [[ $got == "DESK $3" ]]; then echo "ok    $1: $3"; else echo "FAIL  $1: wanted '$3', got '$got'"; fail=1; fi
}
D=rgb\(52,52,52\) P=rgb\(227,227,227\) K=rgb\(227,224,218\)
desk_page desk-dark dark 1 1500 0
desk_run desk-dark "?rm=minimal" "M s300=$D answer=$D editor=$D kix=$K steps=$D left=none"
desk_page desk-paper paper 1 1500 0
desk_run desk-paper "?rm=minimal" "M s300=$P answer=$P editor=$P kix=$K steps=$P left=none"
# U: the minimal editor with focus off goes to /edit with the look in (in the look's white: the next
# page's pre-paint file with focus off), then /edit keeps the look's white. (This stand-in gives
# every page the desk's pre-paint file: bg.js gives /edit the white one with focus off.)
desk_page desk-hop-out dark 0 0 0
desk_run desk-hop-out "?rm=minimal" "E s300=$D answer=rgb(31,31,31) editor=rgb(31,31,31) kix=$D steps=$D>rgb(31,31,31) left=M:rgb(31,31,31)/dark/look"
# The ghost on a drawn /edit page (focus off, Dark) turns it on: the page left behind keeps its look.
desk_page desk-hop-in dark 0 0 2000
desk_run desk-hop-in "" "M s300=$D answer=$D editor=$D kix=$D steps=$D left=E:$D/dark/look"

# A new document (QA, AP on 1.81.29): Docs' home page -> /document/u/0/create, the same editor,
# then Docs swaps in /d/ID/edit by history (no new page). 2.25 read the address once: no Docs
# document page, so one filter on html (report #1's bright blocks on the 11"), no focus mode, no
# hop. Now /create is a document page from the start (the look in parts, the desk, focus mode), and
# when bg.js says the address changed: the minimal editor with focus on; with focus off it stays.
create_page() {   # name, look, focus
  cat > "$T/$1.html" <<HTML
<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
<script>
window.__haintHost = "docs.google.com";
const minimal = new URLSearchParams(location.search).get("rm") === "minimal";
window.__haintPath = minimal ? "/document/d/new/view" : "/document/u/0/create";
let heard = null;
window.chrome = { runtime: { lastError: null, getURL: (p) => p, onMessage: { addListener: (f) => { heard = f; } },
  sendMessage: (m, cb) => cb && cb(m.q === "look" ? { look: "$2", focus: $3 } : { ok: true }) } };
</script><script src="${LOOKJS:-$PWD/assets/paper-ext/look.js}"></script></head>
<body style="margin:0"><div id="docs-chrome" style="height:60px;background:#fff">menus</div>
<div id="docs-editor-container"><div id="docs-editor" style="height:500px"><div class="kix-appview-editor" style="height:300px;background:#fff">the page</div></div></div>
<pre id="out" style="position:absolute;top:700px"></pre>
<script>
const flt = (e) => getComputedStyle(e).filter.startsWith("url") ? "look" : "none";
const seen = () => "html=" + flt(document.documentElement) + " editor=" + flt(document.getElementById("docs-editor-container"))
  + " chrome=" + getComputedStyle(document.getElementById("docs-chrome")).display + " desk=" + getComputedStyle(document.body).backgroundColor.replace(/ /g, "");
if (!minimal) setTimeout(() => {
  sessionStorage.setItem("saw", seen());
  window.__haintPath = "/document/d/new/edit";     // Docs' replaceState, then bg.js's note
  if (heard) heard({ q: "address" });
}, 1500);
setTimeout(() => { document.getElementById("out").textContent = "CREATE " + (sessionStorage.getItem("saw") || "none")
  + " then=" + (minimal ? "minimal" : "same") + " after=" + flt(document.documentElement) + "/" + flt(document.getElementById("docs-editor-container")); }, minimal ? 1500 : 3000);
</script></body></html>
HTML
}
create_run() {   # name, expected
  local got
  got=$(timeout 90 "$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files --window-size=800,800 \
    --virtual-time-budget=9000 --dump-dom "file://$T/$1.html" 2>/dev/null | grep -oE 'CREATE [^<]*' | head -n 1 || true)
  if [[ $got == "CREATE $2" ]]; then echo "ok    $1: $2"; else echo "FAIL  $1: wanted '$2', got '$got'"; fail=1; fi
}
create_page create-dark-focus dark true
create_run create-dark-focus "html=none editor=look chrome=none desk=rgb(52,52,52) then=minimal after=none/look"
create_page create-dark dark false
create_run create-dark "html=none editor=look chrome=block desk=rgb(31,31,31) then=same after=none/look"
create_page create-paper-focus paper true
create_run create-paper-focus "html=none editor=look chrome=none desk=rgb(227,227,227) then=minimal after=none/look"

# The start-of-page probe (QA, AD on 1.81.26: white opening a document on the 11", signed in, Dark,
# focus on, pre-doc in place). A Docs document page sends bg.js one line: the pre-paint file in at
# document_start (its --haint-pre marker) and html's colour then, the timeline, and the first frame
# where a sampled point would show light, naming the element there. Here a white part painted before
# look.js marks html (the look's answer held back 1 s): the probe names it, unmarked and unfiltered;
# then it's filtered dark. Control: the same page with no white part shows no light.
# start-late: the pre-paint CSS goes in after look.js (as Chrome adds registered CSS after the manifest's
# script: 1.81.27's VMs read "pre none"), read again at the parser's first change.
# Two lines since 2.25 (QA, AJ: one ran ~390 characters, bg.js keeps 280): times, then light.
# start-long: three light parts with long names: each name 32 characters, each line within 250
# (bg.js adds "probe tab N: "), nothing cut mid-name. start-throw (AK): the probe's setup throws
# (its --haint-pre read): the page still gets its look. start-canvas (AI): a canvas on top is named,
# not judged. start-other (AL): a filter that isn't the look's counts as unfiltered.
start_page() {   # name, white part (1, long, canvas, other or ""), pre-paint file after look.js (1 or ""), extra script
  local pre='<link rel="stylesheet" href="'"$PWD"'/assets/paper-ext/pre/dark-desk.css">' late="" part=""
  if [[ -n ${3:-} ]]; then pre=""; late="<style>$(cat assets/paper-ext/pre/dark-desk.css)</style>"; fi
  case ${2:-} in
    1) part='<div class="fake-sheet" style="position:absolute;left:0;top:0;width:800px;height:800px;background:#fff"></div>' ;;
    other) part='<div class="fake-sheet" style="position:absolute;left:0;top:0;width:800px;height:800px;background:#fff;filter:brightness(1)"></div>' ;;
    canvas) part='<canvas class="kix-canvas-tile-content" width="800" height="800" style="position:absolute;left:0;top:0"></canvas>' ;;
    long) for k in a b c; do
            local x=0 y=0; [[ $k == b ]] && x=400; [[ $k == c ]] && y=400
            part+="<div class=\"very-long-element-name-number-$k-of-three-for-the-probe another-long-class-name\" id=\"an-element-with-a-long-id-$k\" style=\"position:absolute;left:${x}px;top:${y}px;width:400px;height:400px;background:#fff\"></div>"
          done ;;
  esac
  cat > "$T/$1.html" <<HTML
<!doctype html><html style="background:#ffffff"><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
$pre
<script>
window.__haintHost = "docs.google.com"; window.__haintPath = "/document/d/test/view";
window.__haintRaf = (f) => setTimeout(f, 16);   // (virtual time gives almost no frames)
let lines = [];
${4:-}
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => { if (m.q === "probe") lines.push(m.line);
    setTimeout(() => cb && cb(m.q === "look" ? { look: "dark", focus: true } : m.q === "probe-window" ? { on: true } : { ok: true }), m.q === "look" ? 1000 : 0); } } };
</script><script src="${LOOKJS:-$PWD/assets/paper-ext/look.js}"></script>$late</head>
<body style="margin:0">$part
<div id="docs-editor-container"><div id="docs-editor" style="height:300px"></div></div><pre id="out" style="position:absolute;top:780px"></pre>
<script>setTimeout(() => { const line = lines.join(" | ") || "none";
  document.getElementById("out").textContent = "START " + (${5:-false} ? "marked=" + document.documentElement.getAttribute("data-haint-look") + " lens=" + lines.map((l) => l.length <= 250 ? "ok" : l.length).join(",") + " " : "")
  + line.replace(/start [0-9]+, raf [0-9]+, mark [0-9]+, parts [0-9]+, docs [0-9]+/, "times")
  .replace(/[0-9]+ of [0-9]+ frames, first at [0-9]+/, "N of M frames, first at T").replace(/none in [0-9]+ frames/, "none in M frames").replace(/; at [0-9]+:/, "; at T:").replace(/opaque at [0-9]+:/, "opaque at T:"); }, 4500);</script></body></html>
HTML
}
start_run() {   # name, expected
  local got
  got=$(timeout 90 "$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files --window-size=800,800 \
    --virtual-time-budget=8000 --dump-dom "file://$T/$1.html?rm=minimal" 2>/dev/null | grep -oE 'START [^<]*' | head -n 1 || true)
  if [[ $got == "START $2" ]]; then echo "ok    $1: $2"; else echo "FAIL  $1: wanted '$2', got '$got'"; fail=1; fi
}
start_page start-white 1
start_run start-white "minimal: pre dark-desk, html #343434; times | minimal: light: N of M frames, first at T (unmarked): c,tl,tr,bl,br div.fake-sheet #ffffff unfiltered"
start_page start-clean ""
start_run start-clean "minimal: pre dark-desk, html #343434; times | minimal: light: none in M frames"
start_page start-late "" 1
start_run start-late "minimal: pre none, html #ffffff; at T: pre dark-desk, html #343434; times | minimal: light: none in M frames"
N32a="div#an-element-with-a-long-id-a."; N32b="div#an-element-with-a-long-id-b."; N32c="div#an-element-with-a-long-id-c."   # (32 characters)
start_page start-long long "" "" true
start_run start-long "marked=dark lens=ok,ok minimal: pre dark-desk, html #343434; times | minimal: light: N of M frames, first at T (unmarked): c,tr $N32b #ffffff unfiltered; tl $N32a #ffffff unfiltered; bl $N32c #ffffff unfiltered"
start_page start-throw "" 1 'const gpv = CSSStyleDeclaration.prototype.getPropertyValue; CSSStyleDeclaration.prototype.getPropertyValue = function (k) { if (k === "--haint-pre") throw new Error("probe"); return gpv.call(this, k); };' true
start_run start-throw "marked=dark lens= none"
start_page start-canvas canvas
start_run start-canvas "minimal: pre dark-desk, html #343434; times | minimal: light: none in M frames; opaque at T: c,tl,tr,bl,br canvas.kix-canvas-tile-content unfiltered"
start_page start-other other
start_run start-other "minimal: pre dark-desk, html #343434; times | minimal: light: N of M frames, first at T (unmarked): c,tl,tr,bl,br div.fake-sheet #ffffff unfiltered"

# H, the hover-lag test (QA on 1.81.29; temporary, out in the cleanup version): the panel's hover
# mode, taken from the first answer. On Docs' home page "off" leaves the page alone (no look, no
# no-AI or tidy style, no ghost, the pre-paint file stepped aside), "none" is as now without the
# look's filter, "a" as now; Docs' and Word's home pages send one line per 5 s of pointer movement.
hover_page() {   # name, host, path, mode[, hoverSet]
  cat > "$T/$1.html" <<HTML
<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
<link rel="stylesheet" href="$PWD/assets/paper-ext/pre/dark.css">
<script>
window.__haintHost = "$2"; window.__haintPath = "$3";
window.__haintRaf = (f) => setTimeout(() => f(performance.now()), 16);   // (virtual time gives almost no frames)
const lines = []; let asks = 0;
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => { if (m.q === "look") asks++; if (m.q === "hover") lines.push(m.line);
    cb && cb(m.q === "look" ? { look: "dark", focus: true, hover: "$4", hoverSet: ${5:-false} } : { ok: true }); } } };
</script><script src="${LOOKJS:-$PWD/assets/paper-ext/look.js}"></script></head>
<body><a aria-label="Google apps" href="#">apps</a><div id="docs-sidekick-button-container">Gemini</div><pre id="out"></pre>
<script>
let n = 0; const t = setInterval(() => { dispatchEvent(new PointerEvent("pointermove", { clientX: 100 + n, clientY: 100 })); if (++n >= 60) clearInterval(t); }, 100);
setTimeout(() => {
  const shown = (s) => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== "none"; };
  const start = lines.filter((l) => / page start /.test(l)), moved = lines.filter((l) => !/ page start /.test(l));
  const line = (moved[0] || "none").replace(/raf [0-9]+ p50 [0-9]+ p95 [0-9]+ max [0-9]+ >33 [0-9]+/, "raf N").replace(/event ([0-9]+ p50 [0-9]+ p95 [0-9]+ max [0-9]+|n\/a)/, "event E")
    .replace(/loaf ([0-9]+ style\+layout [0-9]+ ms script [0-9]+ ms|n\/a)/, "loaf L");
  const asksAt = asks;
  setTimeout(() => {
    document.getElementById("out").textContent = "HOVER filter=" + getComputedStyle(document.documentElement).filter.split("(")[0]
      + " html=" + getComputedStyle(document.documentElement).backgroundColor.replace(/ /g, "") + " grid=" + (shown('[aria-label="Google apps"]') ? "shown" : "hidden")
      + " gemini=" + (shown("#docs-sidekick-button-container") ? "shown" : "hidden") + " ghost=" + !!document.querySelector("button.haint-ghost")?.isConnected
      + " checks=" + (asks > asksAt ? "on" : "off") + " tag=" + (document.querySelector(".haint-hover-tag")?.textContent || "none")
      + " start=" + (start.length === 1 ? start[0] : start.length) + " lines=" + moved.length + " " + line;
  }, 2500);
}, 6500);</script></body></html>
HTML
}
hover_run() {   # name, expected
  local got
  got=$(timeout 90 "$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files --window-size=800,800 \
    --virtual-time-budget=12000 --dump-dom "file://$T/$1.html" 2>/dev/null | grep -oE 'HOVER filter=[^<]*' | head -n 1 || true)
  if [[ $got == "HOVER $2" ]]; then echo "ok    $1: $2"; else echo "FAIL  $1: wanted '$2', got '$got'"; fail=1; fi
}
# (QA on 1.81.30: a page left alone still asks, for the test's mode only; each home page sends one
# line as it starts, before the pointer moves; the tag names the page's mode while the file sets it.)
hover_page hover-docs-off docs.google.com /document/u/0/ off true
hover_run hover-docs-off "filter=none html=rgba(0,0,0,0) grid=shown gemini=shown ghost=false checks=on tag=Hover test: off start=hover docs off: page start | look none lines=1 hover docs off: raf N | event E | loaf L | look none"
hover_page hover-docs-none docs.google.com /document/u/0/ none true
hover_run hover-docs-none "filter=none html=rgba(0,0,0,0) grid=hidden gemini=hidden ghost=true checks=on tag=Hover test: none start=hover docs none: page start | look none lines=1 hover docs none: raf N | event E | loaf L | look none"
hover_page hover-docs-a docs.google.com /document/u/0/ a true
hover_run hover-docs-a "filter=url html=rgba(0,0,0,0) grid=hidden gemini=hidden ghost=true checks=on tag=Hover test: a start=hover docs a: page start | look html lines=1 hover docs a: raf N | event E | loaf L | look html"
# No hover-test file: "a", and no tag.
hover_page hover-docs-unset docs.google.com /document/u/0/ a
hover_run hover-docs-unset "filter=url html=rgba(0,0,0,0) grid=hidden gemini=hidden ghost=true checks=on tag=none start=hover docs a: page start | look html lines=1 hover docs a: raf N | event E | loaf L | look html"
# Word's home page: as now (the mode only named); a document page sends no lines and has no tag.
hover_page hover-word-a word.cloud.microsoft / off true
hover_run hover-word-a "filter=url html=rgba(0,0,0,0) grid=shown gemini=shown ghost=true checks=on tag=Hover test: off start=hover word off: page start | look html lines=1 hover word off: raf N | event E | loaf L | look html"
hover_page hover-doc docs.google.com /document/d/x/view off true
hover_run hover-doc "filter=none html=rgb(52,52,52) grid=hidden gemini=hidden ghost=true checks=on tag=none start=0 lines=0 none"

# The mode changing under an open home page (QA on 1.81.30: Austin's run measured "a" throughout):
# the page starts again in the new mode, once. The stand-in panel's answers, one per ask, kept
# across reloads ("*": the file sets it; "alt": a, off, a, off…, then off, which must not loop:
# the second page stays in a, and its tag says the file wants off).
follow_page() {   # name, host, path, answers
  cat > "$T/$1.html" <<HTML
<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
<script>
window.__haintHost = "$2"; window.__haintPath = "$3";
const S = sessionStorage, plan = "$4".split(","), loads = +(S.loads || 0) + 1; S.loads = loads;
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => {
    if (m.q === "hover") S.lines = (S.lines ? S.lines + ";" : "") + m.line;
    if (m.q !== "look") return cb && cb({ ok: true });
    const n = +(S.asks || 0); S.asks = n + 1;
    const a = plan[0] === "alt" ? (n % 2 || n >= 6 ? "off*" : "a*") : plan[Math.min(n, plan.length - 1)];
    cb && cb({ look: "dark", focus: true, hover: a.replace("*", ""), hoverSet: a.endsWith("*") }); } } };
</script><script src="${LOOKJS:-$PWD/assets/paper-ext/look.js}"></script></head>
<body><a aria-label="Google apps" href="#">apps</a><pre id="out"></pre>
<script>setInterval(() => {
  document.getElementById("out").textContent = "FOLLOW loads=" + loads + " filter=" + getComputedStyle(document.documentElement).filter.split("(")[0]
    + " ghost=" + !!document.querySelector("button.haint-ghost")?.isConnected + " tag=" + (document.querySelector(".haint-hover-tag")?.textContent || "none")
    + " starts=" + (S.lines || "").split(";").filter((l) => / page start /.test(l)).map((l) => l.replace(/^hover [a-z]+ ([a-z]+): page start \| look ([a-z]+)$/, "\$1/\$2")).join(",");
}, 500);</script></body></html>
HTML
}
follow_run() {   # name, expected
  local got
  got=$(timeout 90 "$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files --window-size=800,800 \
    --virtual-time-budget=14000 --dump-dom "file://$T/$1.html" 2>/dev/null | grep -oE 'FOLLOW loads=[^<]*' | head -n 1 || true)
  if [[ $got == "FOLLOW $2" ]]; then echo "ok    $1: $2"; else echo "FAIL  $1: wanted '$2', got '$got'"; fail=1; fi
}
follow_page follow-docs-a-off docs.google.com /document/u/0/ "a*,a*,a*,off*"
follow_run follow-docs-a-off "loads=2 filter=none ghost=false tag=Hover test: off starts=a/html,off/none"
follow_page follow-docs-off-none docs.google.com /document/u/0/ "off*,off*,off*,none*"
follow_run follow-docs-off-none "loads=2 filter=none ghost=true tag=Hover test: none starts=off/none,none/none"
# The file taken away: "a" again, and the tag goes.
follow_page follow-docs-off-gone docs.google.com /document/u/0/ "off*,off*,off*,a"
follow_run follow-docs-off-gone "loads=2 filter=url ghost=true tag=none starts=off/none,a/html"
# Only the file appearing with "a": no reload, the tag comes.
follow_page follow-docs-a-set docs.google.com /document/u/0/ "a,a,a,a*"
follow_run follow-docs-a-set "loads=1 filter=url ghost=true tag=Hover test: a starts=a/html"
follow_page follow-word-a-off word.cloud.microsoft / "a*,a*,a*,off*"
follow_run follow-word-a-off "loads=2 filter=url ghost=true tag=Hover test: off starts=a/html,off/html"
follow_page follow-docs-alt docs.google.com /document/u/0/ alt
follow_run follow-docs-alt "loads=2 filter=url ghost=true tag=Hover test: a (set off: reload) starts=a/html,a/html"

# The keyholder's probe (QA, 1.81.14): with the panel's probe on, Alt+click shows what's under
# the pointer and holds the click back; off, Alt+click is an ordinary click.
probe_page() {   # name, probe (true/false)
  cat > "$T/$1.html" <<HTML
<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
<script>
window.__haintHost = "docs.google.com"; window.__haintPath = "/document/d/test/edit";
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => cb(m.q === "look" ? { look: "paper", focus: false, probe: $2 } : { ok: true }) } };
</script><script src="${LOOKJS:-$PWD/assets/paper-ext/look.js}"></script></head>
<body style="margin:0"><div id="docs-chrome" style="height:60px"><button id="zoom" style="margin:10px">100%</button></div>
<div id="docs-editor-container"><div id="docs-editor" style="height:500px"></div></div><pre id="out"></pre>
<script>
let clicked = 0; document.getElementById("zoom").addEventListener("click", () => clicked++);
setTimeout(() => { const b = document.getElementById("zoom").getBoundingClientRect(), x = b.left + 5, y = b.top + 5;
  for (const t of ["pointerdown", "mousedown", "mouseup", "click"]) document.getElementById("zoom").dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, altKey: true, clientX: x, clientY: y })); }, 2500);
setTimeout(() => { const l = [...document.querySelectorAll("div[popover]")].find((d) => /title bar and menus/.test(d.textContent));
  document.getElementById("out").textContent = "PROBE label=" + (l ? (/button#zoom/.test(l.textContent) && /menus: true/.test(l.textContent) ? "ok" : "wrong") : "none") + " clicked=" + clicked;
}, 3500);</script></body></html>
HTML
}
probe_run() {
  local got
  got=$("$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files \
    --virtual-time-budget=6000 --dump-dom "file://$T/$1.html" 2>/dev/null | grep -oE 'PROBE [^<]*' | head -n 1 || true)
  if [[ $got == "PROBE $2" ]]; then echo "ok    $1: $2"; else echo "FAIL  $1: wanted '$2', got '$got'"; fail=1; fi
}
probe_page probe-on true;   probe_run probe-on "label=ok clicked=0"
probe_page probe-off false; probe_run probe-off "label=none clicked=1"

# BI (QA on 1.81.33): an exception in a "b" pass after it took its parts' marks off to measure its
# tries (here: elementsFromPoint, once) puts them back at once (no frame shows them unlooked), and the
# first exception becomes a hover line. Rows kept whole, each with a ⋮ placed against the list (z 2).
cat > "$T/fine-throw.html" <<HTML
<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'">
<script>
window.__haintHost = "docs.google.com"; window.__haintPath = "/document/u/0/";
const lines = [];
window.chrome = { runtime: { lastError: null, getURL: (p) => p,
  sendMessage: (m, cb) => { if (m.q === "hover") lines.push(m.line);
    cb && cb(m.q === "look" ? { look: "dark", focus: false, hover: "b", hoverSet: true } : { ok: true }); } } };
</script><script src="$PWD/assets/paper-ext/look.js"></script></head>
<body style="margin:0"><div class="list" style="position:relative;width:100%">
<div class="row" style="height:40px;background:#f1f3f4">A<button style="position:absolute;z-index:2">x</button></div>
<div class="row" style="height:40px;background:#f1f3f4">B<button style="position:absolute;z-index:2">x</button></div>
<div class="row" style="height:40px;background:#f1f3f4">C<button style="position:absolute;z-index:2">x</button></div>
<div class="row" style="height:40px;background:#f1f3f4">D<button style="position:absolute;z-index:2">x</button></div>
</div><pre id="out"></pre>
<script id="act">
setTimeout(() => {
  const marked = () => document.querySelectorAll(".row[data-haint-fine]").length, before = marked();
  let thrown = 0; const efp = Document.prototype.elementsFromPoint;
  Document.prototype.elementsFromPoint = function (...a) { if (!thrown++) throw new Error("boom"); return efp.apply(this, a); };
  dispatchEvent(new Event("resize"));                       // (tries measured again)
  document.querySelector(".list").classList.add("changed");  // (a pass over the list, in the observer's task)
  queueMicrotask(() => { document.getElementById("out").textContent = "FINE rows=" + before + " after=" + marked() + " thrown=" + thrown
    + " line=" + (lines.find((l) => / error in /.test(l)) || "none").replace(/^hover docs b: error in ([A-Za-z]+): Error boom.*$/, "\$1"); });
}, 3000);</script></body></html>
HTML
got=$(timeout 60 "$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files --window-size=800,800 \
  --virtual-time-budget=6000 --dump-dom "file://$T/fine-throw.html" 2>/dev/null | grep -oE 'FINE rows=[^<]*' | head -n 1 || true)
if [[ $got == "FINE rows=4 after=4 thrown=1 line=fineRecords" ]]; then echo "ok    fine-throw: $got"
else echo "FAIL  fine-throw: wanted 'FINE rows=4 after=4 thrown=1 line=fineRecords', got '$got'"; fail=1; fi

# fineCss's pass (the look's answer, every 2 s, after a resize: under virtual time no frame comes
# first) is guarded too (QA on 1.81.34): a throw there becomes the error line, "fineCss", instead of
# leaving paint (fails without: no line), and the rows stay marked.
sed '/^<script id="act">$/,/<\/script>/d' "$T/fine-throw.html" > "$T/fine-css.html"
cat >> "$T/fine-css.html" <<'HTML'
<script>
setTimeout(() => {
  let thrown = 0; const efp = Document.prototype.elementsFromPoint;
  Document.prototype.elementsFromPoint = function (...a) { if (!thrown++) throw new Error("boom"); return efp.apply(this, a); };
  dispatchEvent(new Event("resize"));
  setTimeout(() => {
    document.getElementById("out").textContent = "CSS thrown=" + thrown + " line=" + (lines.find((l) => / error in /.test(l)) || "none").replace(/^hover docs b: error in ([A-Za-z]+): Error boom.*$/, "$1")
      + " rows=" + document.querySelectorAll(".row[data-haint-fine]").length;
  }, 2600);
}, 3000);</script></body></html>
HTML
got=$(timeout 60 "$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files --window-size=800,800 \
  --virtual-time-budget=8000 --dump-dom "file://$T/fine-css.html" 2>/dev/null | grep -oE 'CSS thrown=[^<]*' | head -n 1 || true)
if [[ $got == "CSS thrown=1 line=fineCss rows=4" ]]; then echo "ok    fine-css: $got"
else echo "FAIL  fine-css: wanted 'CSS thrown=1 line=fineCss rows=4', got '$got'"; fail=1; fi

# BM's lines (QA on 1.81.33, A4): after the first pass, a row that grows past a small box goes from
# whole to split (named, why, what it holds), and back: its bare state goes. None at the start.
sed '/^<script id="act">$/,/<\/script>/d' "$T/fine-throw.html" > "$T/fine-flip.html"
cat >> "$T/fine-flip.html" <<'HTML'
<script>
setTimeout(() => {
  const row = document.querySelector(".row"), list = document.querySelector(".list");
  const at = lines.length;
  row.style.height = "600px"; list.classList.add("a");
  setTimeout(() => {
    row.style.height = "40px"; list.classList.remove("a");
    setTimeout(() => {
      const got = lines.slice(at).filter((l) => / split (flip|bare[+-]) /.test(l) && !/\/30 look \|/.test(l)).map((l) => l.replace(/^hover docs b: split /, "").replace(/ static z\S+ [\d.]+% /, " "));
      document.getElementById("out").textContent = "FLIP start=" + lines.slice(0, at).filter((l) => / split (flip|bare)/.test(l) && !/\/30 look \|/.test(l)).length + " " + got.join(" ; ");
    }, 300);
  }, 300);
}, 3000);</script></body></html>
HTML
got=$(timeout 60 "$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files --window-size=800,800 \
  --virtual-time-budget=6000 --dump-dom "file://$T/fine-flip.html" 2>/dev/null | grep -oE 'FLIP start=[^<]*' | head -n 1 || true)
want="FLIP start=0 flip 1/30 div.row | why area; esc 5:button absolute z2 | own text BARE | holds 1 parts 0 fills ; bare- 2/30 div.row | now whole | holds 0 parts 0 fills"
if [[ $got == "$want" ]]; then echo "ok    fine-flip: $got"; else echo "FAIL  fine-flip: wanted '$want', got '$got'"; fail=1; fi

# fineTimed's whole-page fallback (a box no longer in the page, or whose parent was never looked
# at) is counted in the hover lines, "fallback whole N" (QA on 1.81.34): here the page moves its list
# into a new wrapper while the pointer moves; the rows stay marked after the move.
sed '/^<script id="act">$/,/<\/script>/d' "$T/fine-throw.html" \
  | sed 's|^window.__haintHost = "docs.google.com"; window.__haintPath = "/document/u/0/";$|&\nwindow.__haintRaf = (f) => setTimeout(() => f(performance.now()), 16);|' > "$T/fine-whole.html"
cat >> "$T/fine-whole.html" <<'HTML'
<script>
setTimeout(() => {
  const list = document.querySelector(".list"), w = document.createElement("div");
  w.className = "wrap"; list.before(w); w.append(list); list.classList.add("moved");
  const mv = setInterval(() => dispatchEvent(new PointerEvent("pointermove")), 200); setTimeout(() => clearInterval(mv), 5800);
  setTimeout(() => {
    const raf = lines.filter((l) => / raf /.test(l));
    document.getElementById("out").textContent = "WHOLE rows=" + document.querySelectorAll(".row[data-haint-fine]").length
      + " lines=" + (raf.length > 0) + " " + (raf.every((l) => / fallback whole \d+$/.test(l)) ? "counted" : "missing: " + raf[0]);
  }, 6000);
}, 3000);</script></body></html>
HTML
got=$(timeout 90 "$CHROME" --headless=new --no-sandbox --disable-gpu --allow-file-access-from-files --window-size=800,800 \
  --virtual-time-budget=12000 --dump-dom "file://$T/fine-whole.html" 2>/dev/null | grep -oE 'WHOLE rows=[^<]*' | head -n 1 || true)
if [[ $got == "WHOLE rows=4 lines=true counted" ]]; then echo "ok    fine-whole: $got"
else echo "FAIL  fine-whole: wanted 'WHOLE rows=4 lines=true counted', got '$got'"; fail=1; fi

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

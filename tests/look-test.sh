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

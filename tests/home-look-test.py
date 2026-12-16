"""Docs' home page in the hover test's mode "b" (QA, H-D on 1.81.31): the same look as "a" without
one filter over the window.

On a stand-in Docs home page over local HTTPS (as docs-open-test.py: `--host-resolver-rules`, no
Google), built like Docs' own: a fixed bar with a z-index, a grey template band, a sticky list header
without one, rows with a light blue hover and a translucent one, blue links, pictures, a pop-up menu
and a round fixed button. For each mode the page loads fresh (the panel stand-in says the mode, the
tag names it), then:
  1. still pictures, Paper and Dark, at the top, scrolled (the bars over the rows), and a row hovered:
     "b" draws the same pixels as "a": at most a twentieth of a percent differ by more than a few
     levels (where the page draws one part over another: its rows' text over its own sticky header);
  2. "b" puts no filter on html, every filtered part is small (an eighth of the window at most), the
     band's grey is given directly, and the sticky header without a z-index is lifted;
  3. the hover lines reach the panel: "hover docs b: … look fine …", 0 bare;
  4. the split lines as the page starts (QA, 1.81.32 item 1);
  5. rows like the ones real Docs split: a state layer, a ⋮ placed against the list (kept whole, or
     split where it would move), a selected row, a menu by class: b matches a hovered and selected,
     its marks right in the first frame.
Fails before H-D ("b" was taken as "a": one filter on html). How long a hover takes here (software
GL) is printed for each mode, for reading only. The 11" is the real check.
Needs Playwright and Pillow, under Xvfb:
    xvfb-run -a -s "-screen 0 1280x900x24" python3 tests/home-look-test.py OUTDIR
(HAINT_CHROME=/path/to/chrome to use another browser than Playwright's.)
"""
import http.server, json, os, shutil, ssl, subprocess, sys, tempfile, threading, time, urllib.parse
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
import importlib.machinery, importlib.util

ROOT = Path(__file__).resolve().parent.parent
# The real panel's limits and snapshot rules for the stand-in (1.81.36, report #24: a stand-in with no
# cap let a 16 KB limit through CI): its POST limits per route and keep_home_snap, from panel-server.py.
_state_dir = Path(tempfile.mkdtemp())
os.environ["CARREL_LIB_DIR"] = os.environ["CARREL_STATE_DIR"] = str(_state_dir)
panel = importlib.util.module_from_spec(importlib.util.spec_from_loader(
    "panel_server", importlib.machinery.SourceFileLoader("panel_server", str(ROOT / "package/usr/lib/carrel/panel-server.py"))))
panel.__spec__.loader.exec_module(panel)
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "home-look"); OUT.mkdir(parents=True, exist_ok=True)
PANEL_PORT, W, H = 8099, 1100, 800
HOME = "https://docs.google.com/document/u/0/"
LEVEL, SHARE = 8, 0.0005                # at most SHARE of the pixels differ by more than LEVEL
state = {"look": "paper", "focus": False, "tour": "seen", "hover": "a", "hoverSet": True}
hover_lines = []
snaps = []                              # (kind, text) as the panel got them (QA on 1.81.33, A1)
refused = []                            # (route, why) the stand-in refused by the real panel's rules
fails = []


def check(ok, what):
    print(("ok    " if ok else "FAIL  ") + what, flush=True)
    if not ok: fails.append(what)


def stamp():
    return f"{state['look']}/{state['focus']}/hover-{state['hover']}"


class Panel(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        if "wait" in q:
            end = time.monotonic() + 25
            while stamp() == q["wait"][0] and time.monotonic() < end: time.sleep(0.05)
        self.answer({**state, "stamp": stamp(), "addon": "0"})

    def do_POST(self):
        path, n = urllib.parse.urlparse(self.path).path, int(self.headers.get("Content-Length") or 0)
        if n > panel.post_limit(path):  # the real panel's limit for the route, checked before reading
            refused.append((path, f"{n} bytes over {panel.post_limit(path)}"))
            return self.answer({"error": "too large"}, 413)
        body = self.rfile.read(n)
        try:
            d = json.loads(body or b"{}")
            if d.get("event") == "hover": hover_lines.append(d.get("line"))
            if path == "/api/home-snap":    # the real panel's rules: kind, size, type
                if panel.keep_home_snap(d).get("ok"): snaps.append((d.get("kind"), d.get("text") or ""))
                else: refused.append((path, "keep_home_snap refused it"))
        except ValueError: refused.append((path, "not JSON"))
        self.answer({"ok": True})

    def answer(self, d, code=200):
        b = json.dumps(d).encode()
        self.send_response(code); self.send_header("Content-Type", "application/json")
        try:
            self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
        except OSError: pass

    def log_message(self, *a): pass


PIC = ("data:image/svg+xml," + urllib.parse.quote(
    '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="52"><rect width="40" height="52" fill="#fff"/>'
    '<rect x="6" y="8" width="28" height="4" fill="#4285f4"/><rect x="6" y="16" width="20" height="3" fill="#9aa0a6"/>'
    '<rect x="6" y="24" width="24" height="12" fill="#e8f0fe"/><circle cx="30" cy="44" r="5" fill="#ea4335"/></svg>'))
def rows(more):
  return "\n".join(
    f'<div class="row{" sel" if i == 3 else " soft" if i == 5 else ""}"><img class="pic" src="{PIC}" alt="">'
    f'<span class="title">{"Chapter " + str(i + 1) + " notes" if i % 3 else "A letter to the editor, " + str(i)}</span>'
    f'<span class="owner">{"me" if i % 2 else "<a href=#>Lauren</a>"}</span><span class="date">Dec {i % 28 + 1}, 2026</span>'
    + ('<button class="more" aria-label="More">⋮</button>' if more else '') + '</div>' for i in range(40))
# QA on 1.81.32, item 5: rows like the ones real Docs split. A state layer (::before) that shows on
# hover; a ⋮ placed against the list (a static row: the list holds it), twice where filtering the row
# keeps it where it is and once where it would move (the row 60 px short: split, its own hover and
# selected colours given directly); a row whose badge with a z-index sits under a sticky bar beside
# it (split, its ::before filtered on its own). A click selects a row; a ⋮'s click opens a menu.
def rows2():
  kinds = ("st", "stat", "stat", "move", "st zb")
  return "\n".join(
    f'<div class="row {k}"><img class="pic" src="{PIC}" alt=""><span class="title">Draft {i + 1}</span>'
    f'<span class="owner">me</span><span class="date">Nov {i + 3}, 2026</span>'
    + ('<span class="badge"></span>' if "zb" in k else '') + '<button class="more" aria-label="More">⋮</button></div>'
    for i, k in enumerate(kinds))
TILES = "\n".join(f'<div class="tile"><div class="paper"><div class="line" style="background:{c}"></div></div><div class="name">{n}</div></div>'
                  for n, c in (("Blank", "#4285f4"), ("Letter", "#34a853"), ("Résumé", "#fbbc04"), ("Project", "#ea4335"), ("Notes", "#1a73e8")))
def home_page(plain):
  # (plain: rows in the page's flow, no button placed in them: the sticky header is then lifted.)
  ROWS = rows(not plain)
  return f"""<!doctype html><html><head><title>Google Docs</title><style>
body {{ margin: 0; font: 14px Arial, sans-serif; color: #3c4043; background: #fff; }}
header {{ position: fixed; top: 0; left: 0; right: 0; height: 64px; background: #fff; display: flex; align-items: center;
  padding: 0 16px; box-shadow: 0 1px 2px rgba(60,64,67,.3); z-index: 3; }}
.logo {{ width: 40px; height: 40px; border-radius: 4px; background: #4285f4; }}
.app {{ margin-left: 8px; font-size: 22px; color: #5f6368; }}
.search {{ margin-left: 40px; flex: 1; max-width: 640px; height: 46px; border-radius: 8px; background: #f1f3f4;
  color: #5f6368; display: flex; align-items: center; padding-left: 16px; }}
.avatar {{ margin-left: auto; width: 32px; height: 32px; border-radius: 50%; background: #1a73e8; color: #fff; text-align: center; line-height: 32px; }}
main {{ padding-top: 64px; }}
.band {{ background: #f1f3f4; padding: 16px 0 24px; }}
.band .inner, .list {{ width: 880px; margin: 0 auto; }}
.band h2 {{ font-size: 16px; font-weight: 400; color: #202124; margin: 0 0 12px; }}
.tiles {{ display: flex; gap: 16px; }}
.tile .paper {{ width: 144px; height: 186px; background: #fff; border: 1px solid #dadce0; border-radius: 4px; position: relative; }}
.tile:hover .paper {{ border-color: #8ab4f8; }}
.tile .line {{ position: absolute; left: 24px; right: 24px; top: 30px; height: 6px; }}
.tile .name {{ margin-top: 8px; color: #202124; }}
.listhead {{ position: sticky; top: 64px; background: #fff; height: 56px; display: flex; align-items: center;
  border-bottom: 1px solid #dadce0; color: #202124; font-weight: 500; }}
.row {{ position: {"static" if plain else "relative"}; display: flex; align-items: center; height: 52px; padding: 0 12px; border-radius: 26px; }}
.row:hover {{ background: #f1f3f4; }}
.row.sel {{ background: #e8f0fe; }}
.row.soft {{ background: rgba(26,115,232,.12); }}
.pic {{ width: 20px; height: 26px; margin-right: 16px; }}
.title {{ flex: 1; color: #202124; }}
.owner {{ width: 140px; }} .owner a {{ color: #1a73e8; }}
.date {{ width: 140px; color: #5f6368; }}
.more {{ position: absolute; right: 8px; width: 32px; height: 32px; border: 0; border-radius: 50%; background: transparent; color: #5f6368; }}
.row:hover .more {{ background: #e8eaed; }}
.menu {{ position: absolute; top: 380px; left: 660px; width: 200px; background: #fff; border-radius: 4px; z-index: 2000;
  box-shadow: 0 2px 6px rgba(60,64,67,.35); padding: 8px 0; }}
.menu div {{ padding: 8px 16px; }} .menu .on {{ background: #e8f0fe; color: #174ea6; }}
.list2 {{ position: relative; }}
.row.st::before {{ content: ""; position: absolute; inset: 0; border-radius: 26px; background: #1a73e8; opacity: 0; pointer-events: none; }}
.row.st:hover::before {{ opacity: .08; }}
.row.stat, .row.move {{ position: static; }}
.row.move {{ margin-right: 60px; }}
.row.picked {{ background: #c2e7ff; }}
.badge {{ position: absolute; z-index: 1; left: 300px; top: 44px; width: 60px; height: 20px; border-radius: 10px; background: #fce8e6; }}
.menu2 {{ display: none; position: absolute; left: 600px; width: 180px; background: #fff; border-radius: 4px; z-index: 2000;
  box-shadow: 0 2px 6px rgba(60,64,67,.35); padding: 8px 0; }}
.menu2.open {{ display: block; }} .menu2 div {{ padding: 8px 16px; }}
.fab {{ position: fixed; right: 96px; bottom: 32px; width: 56px; height: 56px; border-radius: 50%; background: #c2e7ff; z-index: 5; }}
</style></head><body>
<header><div class="logo"></div><span class="app">Docs</span><div class="search">Search</div><div class="avatar">A</div></header>
<main><section class="band"><div class="inner"><h2>Start a new document</h2><div class="tiles">{TILES}</div></div></section>
{"" if plain else '<section class="list list2">' + rows2() + '</section>'}
<section class="list"><div class="listhead">Recent documents</div>{ROWS}</section></main>
<div class="menu"><div>Rename</div><div class="on">Remove</div><div>Open in new tab</div></div>
<div class="fab"></div>
<div class="menu2"><div>Open</div><div>Rename</div><div>Remove</div></div>
<script>
document.addEventListener("click", (e) => {{
  const r = e.target.closest(".row");
  if (!r) return;
  for (const x of document.querySelectorAll(".row.picked")) x.classList.remove("picked");
  r.classList.add("picked");
  const m = document.querySelector(".menu2");
  if (e.target.closest(".more")) {{ m.style.top = (r.getBoundingClientRect().bottom + scrollY) + "px"; m.classList.add("open"); }}
}});
</script>
</body></html>"""


# QA on 1.81.36 (#26/#27, structure only): the home page's list as real Docs builds it. Rows are
# div.docs-homescreen-list-item (flex, static, 900x50, white; our filter on every row), then the ⋮
# (div.docs-homescreen-item-overflow, 36x36) and an absolute 0x0 div.docs-homescreen-dummyanchor, in
# div.docs-homescreen-item-section (role=listbox) inside div.docs-homescreen-list-container, two of
# them, in a tall item container. The ⋮'s click adds div.jfk-bubble.docsshared-menu-bubble (absolute,
# z-index 1201, white, 242x172) as the last child of the HOVERED ROW, placed by measuring against its own
# containing block (Docs' placement is right with the row's filter: the stand-in's is too), opening up
# when there is no room below. Hidden bubbles of the same class sit in two dropdowns (display none).
# The header is fixed at z-index 986. The hover colour is a colour() value (the snapshot's "bg-other").
def menu_page():
  def row(i):
    return (f'<div class="docs-homescreen-list-item goog-control"><div class="list-item-cells"><span class="t">Draft {i}</span></div>'
            f'<div class="docs-homescreen-item-overflow" role="button" aria-expanded="false" tabindex="0"></div>'
            f'<div class="docs-homescreen-dummyanchor"></div></div>')
  hidden = ('<div class="goog-menu-button"><div class="jfk-bubble docsshared-menu-bubble" style="display:none"><div class="jfk-bubble-content-id">'
            '<div class="goog-menu goog-menu-vertical" role="menu"><div class="goog-menuitem">x</div></div></div></div></div>')
  return f"""<!doctype html><html><head><title>Google Docs</title><style>
body {{ margin: 0; font: 14px Arial, sans-serif; color: #3c4043; background: #fff; }}
.gb_Za {{ position: fixed; top: 0; left: 0; right: 0; height: 64px; background: #fff; z-index: 986; box-shadow: 0 1px 2px rgba(60,64,67,.3); }}
.docs-homescreen-itemholder-content {{ padding-top: 64px; }}
.docs-homescreen-list-container {{ width: 900px; margin: 0 0 0 60px; }}
.docs-homescreen-item-section {{ display: block; }}
h3 {{ width: 900px; margin: 24px 0 8px 60px; font-weight: 500; }}
.docs-homescreen-list-item {{ display: flex; align-items: center; width: 900px; height: 50px; background: #fff; }}
.docs-homescreen-list-item:hover {{ background: color-mix(in srgb, #ffffff 88%, #1a73e8 12%); }}
.list-item-cells {{ flex: 1; padding-left: 16px; }}
.docs-homescreen-item-overflow {{ width: 36px; height: 36px; border-radius: 50%; background: #e8eaed; margin-right: 8px; }}
.docs-homescreen-dummyanchor {{ position: absolute; width: 0; height: 0; }}
.jfk-bubble {{ position: absolute; z-index: 1201; width: 242px; height: 172px; background: #fff; box-shadow: 0 2px 8px rgba(60,64,67,.45); }}
.jfk-bubble .goog-menu {{ position: relative; z-index: 1003; background: #fff; }}
.jfk-bubble .goog-menuitem {{ height: 40px; line-height: 40px; padding-left: 16px; }}
.jfk-bubble-arrow {{ position: absolute; bottom: -8px; left: 114px; width: 12px; height: 12px; background: #fff; }}
</style></head><body>
<div class="gb_Za gb_Xb"></div>
<div class="docs-homescreen-itemholder-content"><div class="docs-homescreen-item-container">
<div class="docs-homescreen-list-container"><div class="docs-homescreen-item-section" role="listbox">{"".join(row(i) for i in range(9))}</div></div>
<h3>Earlier</h3>
<div class="docs-homescreen-list-container"><div class="docs-homescreen-item-section" role="listbox">{"".join(row(i) for i in range(9, 47))}</div></div>
</div></div>
{hidden}{hidden}
<script>
let bubble = null;
function closeBubble(how) {{
  if (!bubble) return;
  if (how === "hide") bubble.style.display = "none"; else bubble.remove();
  bubble.parentElement && bubble.parentElement.querySelector(".docs-homescreen-item-overflow").setAttribute("aria-expanded", "false");
  bubble = null;
}}
document.addEventListener("click", (e) => {{
  const o = e.target.closest(".docs-homescreen-item-overflow");
  if (bubble && !bubble.contains(e.target)) closeBubble("remove");
  if (!o) return;
  const row = o.closest(".docs-homescreen-list-item");
  bubble = document.createElement("div");
  bubble.className = "jfk-bubble docsshared-menu-bubble";
  bubble.innerHTML = '<div class="jfk-bubble-content-id"><div class="goog-menu goog-menu-vertical docs-homescreen-iconmenu" role="menu">'
    + '<div class="goog-menuitem">a</div><div class="goog-menuitem">b</div><div class="goog-menuitem">c</div>'
    + '<div class="goog-menuitem goog-option"><span class="goog-option-selected"></span>d</div></div></div>'
    + '<div class="jfk-bubble-arrow-id jfk-bubble-arrow jfk-bubble-arrowdown"></div>';
  row.appendChild(bubble);
  o.setAttribute("aria-expanded", "true");
  // Placement against whatever the bubble's containing block is (the row, once it is filtered).
  bubble.style.left = "0px"; bubble.style.top = "0px";
  const b0 = bubble.getBoundingClientRect(), r = o.getBoundingClientRect(), up = r.bottom + 190 > innerHeight;
  bubble.style.left = (r.left + r.width / 2 - 121 - b0.left) + "px";
  bubble.style.top = ((up ? r.top - 172 - 8 : r.bottom + 8) - b0.top) + "px";
  bubble.setAttribute("data-way", up ? "up" : "down");
}}, true);
addEventListener("keydown", (e) => {{ if (e.key === "Escape") closeBubble("hide"); }});
</script></body></html>"""

# BT (QA on 1.81.37, #28/#29/#30, the Mac): the ⋮'s menu opened at the top of the page. Docs' bubble is
# placed by Closure's positionAtAnchor: left/top = the trigger's page position minus the page offset of
# bubble.offsetParent, measured ONCE as the bubble is shown, then the opacity fade. offsetParent is the row
# while the row has our filter (a filter is a containing block) and the item container once it has not, so a
# row that loses its filter AFTER the bubble was placed moves the bubble by (row origin - container origin).
# The structure of #29/#30: a full-width fixed header at z-index 986 over the bubble's x range; small
# nested boxes (list-container, item-section: two rows each, about a tenth of the window), static, no
# z-index; a positioned item container; rows 40 or more down; more groups appended after a scroll.
def closure_page(big=False):
  def row(i):
    return (f'<div class="docs-homescreen-list-item goog-control"><div class="list-item-cells"><span class="t">Draft {i}</span></div>'
            f'<div class="docs-homescreen-item-overflow" role="button" aria-expanded="false" tabindex="0"></div>'
            f'<div class="docs-homescreen-dummyanchor"></div></div>')
  def group(k):
    return (f'<div class="docs-homescreen-list-container"><div class="docs-homescreen-item-section" role="listbox">'
            f'{row(2 * k)}{row(2 * k + 1)}</div></div>')
  hidden = ('<div class="goog-menu-button"><div class="jfk-bubble docsshared-menu-bubble" style="display:none"><div class="jfk-bubble-content-id">'
            '<div class="goog-menu goog-menu-vertical" role="menu"><div class="goog-menuitem">x</div></div></div></div></div>')
  # (big: the list is one container with all its rows: too big to be a part, the row is the part)
  whole_list = ('<div class="docs-homescreen-list-container"><div class="docs-homescreen-item-section" role="listbox">'
                + "".join(row(i) for i in range(80)) + '</div></div>') if big else "".join(group(k) for k in range(40))
  return f"""<!doctype html><html><head><title>Google Docs</title><style>
body {{ margin: 0; font: 14px Arial, sans-serif; color: #3c4043; background: #fff; }}
.gb_Za {{ position: fixed; top: 0; left: 0; right: 0; height: 64px; background: #fff; z-index: 986; box-shadow: 0 1px 2px rgba(60,64,67,.3); }}
.docs-homescreen-itemholder-content {{ padding-top: 64px; }}
.docs-homescreen-item-container {{ position: relative; }}
.docs-homescreen-list-container {{ width: 900px; margin: 0 0 0 60px; }}
.docs-homescreen-item-section {{ display: block; }}
.docs-homescreen-list-item {{ display: flex; align-items: center; width: 900px; height: 50px; background: #fff; }}
.docs-homescreen-list-item:hover {{ background: color-mix(in srgb, #ffffff 88%, #1a73e8 12%); }}
.list-item-cells {{ flex: 1; padding-left: 16px; }}
.docs-homescreen-item-overflow {{ width: 36px; height: 36px; border-radius: 50%; background: #e8eaed; margin-right: 8px; }}
.docs-homescreen-dummyanchor {{ position: absolute; width: 0; height: 0; }}
.jfk-bubble {{ position: absolute; z-index: 1201; width: 242px; height: 172px; background: #fff; box-shadow: 0 2px 8px rgba(60,64,67,.45);
  opacity: 0; transition: opacity .3s linear; }}
.jfk-bubble .goog-menu {{ position: relative; z-index: 1003; background: #fff; }}
.jfk-bubble .goog-menuitem {{ height: 40px; line-height: 40px; padding-left: 16px; }}
.jfk-bubble-arrow {{ position: absolute; bottom: -8px; left: 114px; width: 12px; height: 12px; background: #fff; }}
</style></head><body>
<div class="gb_Za gb_Xb"></div>
<div class="docs-homescreen-itemholder-content"><div class="docs-homescreen-item-container" id="items">{whole_list}</div></div>
{hidden}{hidden}
<script>
let bubble = null, groups = 40;
function loadMore() {{          // (Docs adds rows as the list is scrolled)
  const box = document.getElementById("items"), t = document.createElement("template");
  t.innerHTML = {json.dumps("".join(group(k) for k in range(1000, 1010)))};
  box.appendChild(t.content);
}}
function grow() {{              // (rows loaded into the open menu's own list: its boxes are no longer small)
  const sec = bubble.closest(".docs-homescreen-item-section"), t = document.createElement("template");
  t.innerHTML = {json.dumps("".join(row(k) for k in range(2000, 2014)))};
  sec.appendChild(t.content);
}}
function closeBubble(how) {{
  if (!bubble) return;
  if (how === "hide") bubble.style.display = "none"; else bubble.remove();
  bubble.parentElement && bubble.parentElement.querySelector(".docs-homescreen-item-overflow").setAttribute("aria-expanded", "false");
  bubble = null;
}}
// Closure's getOffsetParentPageOffset: the page position of the offsetParent (none for body).
function pageOffset(el) {{
  if (!el || el === document.body || el === document.documentElement) return [0, 0];
  const r = el.getBoundingClientRect();
  return [r.left + scrollX + el.clientLeft, r.top + scrollY + el.clientTop];
}}
// What happens to our marks while a menu is shown (the add-on writes them; the page sees every change).
window.__flips = [];
new MutationObserver((rs) => {{ for (const r of rs) window.__flips.push([r.attributeName.replace("data-haint-", ""), r.oldValue === null ? "set" : r.target.hasAttribute(r.attributeName) ? "changed" : "removed",
    name(r.target).replace("docs-homescreen-", "").slice(0, 30), !!r.target.closest("[data-new]")]); }})
  .observe(document, {{ attributes: true, subtree: true, attributeOldValue: true, attributeFilter: ["data-haint-fine", "data-haint-fmenu", "data-haint-fill"] }});
const name = (e) => !e ? "none" : e.tagName.toLowerCase() + (e.className ? "." + String(e.className).split(" ").join(".") : "");
function addBubble(o) {{
  const row = o.closest(".docs-homescreen-list-item");
  bubble = document.createElement("div");
  bubble.className = "jfk-bubble docsshared-menu-bubble";
  bubble.innerHTML = '<div class="jfk-bubble-content-id"><div class="goog-menu goog-menu-vertical docs-homescreen-iconmenu" role="menu">'
    + '<div class="goog-menuitem">a</div><div class="goog-menuitem">b</div><div class="goog-menuitem">c</div>'
    + '<div class="goog-menuitem goog-option"><span class="goog-option-selected"></span>d</div></div></div>'
    + '<div class="jfk-bubble-arrow-id jfk-bubble-arrow jfk-bubble-arrowdown"></div>';
  row.appendChild(bubble);
  o.setAttribute("aria-expanded", "true");
}}
function placeBubble(o) {{          // positionAtAnchor: once, against the offsetParent as it is now.
  const t = o.getBoundingClientRect(), up = t.bottom + 190 > innerHeight;
  const L = t.left + scrollX + t.width / 2 - 121, T = up ? t.top + scrollY - 172 - 8 : t.bottom + scrollY + 8;
  const op = bubble.offsetParent, off = pageOffset(op);
  bubble.style.left = (L - off[0]) + "px"; bubble.style.top = (T - off[1]) + "px";
  bubble.setAttribute("data-way", up ? "up" : "down");
  window.__show = {{ L, T, op: name(op), at: performance.now() }};
  requestAnimationFrame(() => {{ bubble && (bubble.style.opacity = "1"); }});   // the fade
}}
document.addEventListener("click", (e) => {{
  const o = e.target.closest(".docs-homescreen-item-overflow");
  if (bubble && !bubble.contains(e.target)) closeBubble("remove");
  if (!o) return;
  addBubble(o); placeBubble(o);
}}, true);
// A row that comes in with its menu already open (never looked at before it holds a shown bubble); the
// bubble is placed one task later, as Docs measures after it shows it.
function showNew() {{
  const box = document.getElementById("items"), t = document.createElement("template");
  t.innerHTML = {json.dumps("".join(group(k) for k in range(3000, 3001)))};
  box.appendChild(t.content);
  box.lastElementChild.setAttribute("data-new", "");
  const o = [...box.querySelectorAll(".docs-homescreen-item-overflow")].pop();
  addBubble(o);
  scrollTo(0, scrollY + o.getBoundingClientRect().top - 300);
  setTimeout(() => placeBubble(o), 0);
}}
addEventListener("keydown", (e) => {{ if (e.key === "Escape") closeBubble("hide"); }});
</script></body></html>"""


# QA on 1.81.34, A5: a stand-in whose list sits after 700 elements (a drawer with Docs-length class
# names, before it in body order) and 20 levels deep, with a pre-rendered hidden Closure menu: the
# list's rows, the hovered row, the ⋮ clicked and the open menu must still be in each moment whole.
def deep_page():
  page = home_page(False).replace('<section class="list list2">' + rows2() + '</section>', "")
  drawer = ('<nav class="drawer" style="position:fixed;left:0;top:64px;width:90px;height:700px;overflow:hidden;z-index:4;background:#fff">'
            + "".join(f'<div class="docs-homescreen-drawer-item-{i} goog-inline-block docs-material" style="height:1px"></div>' for i in range(700))
            + '</nav>')
  hidden = ('<div class="goog-menu goog-menu-vertical docs-material" role="menu" style="visibility:hidden;position:absolute;left:-1000px;top:-1000px">'
            + "".join(f'<div class="goog-menuitem"><div class="goog-menuitem-content">Item {i}</div></div>' for i in range(8)) + '</div>')
  page = page.replace("<body>\n", "<body>\n" + hidden + drawer, 1)
  a = page.index('<section class="list">')
  b = page.index("</section>", a) + len("</section>")
  return page[:a] + "".join(f'<div class="lv{k}">' for k in range(20)) + page[a:b] + "</div>" * 20 + page[b:]


# The stand-in's list as real Docs gives it (menu_page): the ⋮ of row i, with row i's centre scrolled to y.
OVERFLOW = """([i, at]) => { const r = document.querySelectorAll('.docs-homescreen-list-item')[i];
  scrollTo(0, scrollY + r.getBoundingClientRect().top + 25 - at);
  const o = r.querySelector('.docs-homescreen-item-overflow').getBoundingClientRect();
  return [o.left + o.width / 2, o.top + o.height / 2]; }"""


def open_menu(page, i, at):
    """Row i's centre at y=at, the pointer held on it 1.2 s, then its ⋮ clicked: the way Docs' menu opens."""
    page.mouse.move(W - 5, 140); page.wait_for_timeout(200)
    x, y = page.evaluate(OVERFLOW, [i, at])
    page.wait_for_timeout(300)
    page.mouse.move(300, y, steps=3); page.wait_for_timeout(1200)
    page.mouse.click(x, y); page.wait_for_timeout(700)


def run_menu(ctx, look="dark"):
    """QA on 1.81.36 (#26/#27): Docs' real list as a stand-in, in "b": the menu moment's snapshot (BQ)."""
    state.update(hover="b", look=look)
    page = ctx.new_page()
    page.set_viewport_size({"width": W, "height": H})
    k = len(snaps)
    page.goto(HOME.replace("/u/0/", "/u/3/"))
    page.wait_for_function("(document.querySelector('.haint-hover-tag') || {}).textContent === 'Hover test: b'", timeout=20000)
    settle(page, look)
    page.wait_for_timeout(2500)
    open_menu(page, 20, 700)            # a row near the window's foot: opens upward, as in #26
    out = {"snaps": snaps[k:], "page": page}
    page.keyboard.press("Escape"); page.mouse.click(W - 40, 300); page.wait_for_timeout(500)
    menu_way(page, 1, 150, "down", look)    # a row near the top: over the later rows (QA's BL: painted under them)
    menu_way(page, 20, 700, "up", look)      # a row near the foot: over earlier ones
    return out


def check_menu_snap(sn):
    """BQ: the menu moment names the bubble's menu, not a list of rows; and says what stacks it."""
    m = sn.get("menu", "")
    lines = m.split("\n")
    menu = next((l for l in lines if l.startswith("menu (")), "")
    matched = next((l for l in lines if l.startswith("menu matched: ")), "")
    check(sorted(sn) == ["hover", "menu", "rest"], f"BQ: the three moments on the Docs-like list ({sorted(sn)})")
    check("jfk-bubble" in menu and not menu.endswith("item-section") and "item-section" not in menu.split(" > ")[-1],
          f"BQ: the menu is the bubble's goog-menu, not the row list ({menu[-110:]})")
    check("menu matched: div.goog-menu.goog-menu-vertical.docs-homescreen-iconmenu role=menu in div.jfk-bubble.docsshared-menu-bubble" in matched,
          f"BQ: the matched element's class and role are printed ({matched[:160]})")
    stack = [l for l in lines if l.startswith("stack ")]
    check(stack and stack[0].startswith("stack 0: div.jfk-bubble") and " z1201" in stack[0] and stack[-1].endswith(": html")
          and any("docs-homescreen-list-item" in l and "flhaint-f-" in l for l in stack),
          f"BQ: the bubble's stack up to html, the row's filter in it ({len(stack)} lines: {' / '.join(l[:50] for l in stack[:3])})")
    at = {l.split(":")[0]: l for l in lines if l.startswith("at ")}
    check(sorted(at) == ["at bottom left", "at bottom right", "at centre", "at top left", "at top right"] and "nothing" not in at.get("at centre", "nothing"),
          f"BQ: what is at the bubble's centre and four corners ({[l[:60] for l in at.values()][:2]})")


# BL (QA on 1.81.36, #26/#27): a bubble in a filtered row paints under every later row unless the row is
# lifted to the bubble's own z-index. Both ways: down over later rows, up over earlier ones.
BUBBLE_HITS = """() => {
  const b = [...document.querySelectorAll('.jfk-bubble')].find((x) => x.closest('.docs-homescreen-list-item') && getComputedStyle(x).display !== 'none');
  if (!b) return null;
  const r = b.getBoundingClientRect(), row = b.closest('.docs-homescreen-list-item');
  const at = [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) => {
    const x = r.left + Math.min(Math.max(r.width * u, 3), r.width - 3), y = r.top + Math.min(Math.max(r.height * v, 3), r.height - 3);
    const h = document.elementFromPoint(x, y);
    return !!h && b.contains(h);
  });
  const cs = getComputedStyle(row);
  return { way: b.getAttribute('data-way'), at, bg: cs.backgroundColor, filter: cs.filter, z: cs.zIndex, pos: cs.position,
           marked: document.querySelectorAll('[data-haint-fmenu]').length, rowMarked: row.getAttribute('data-haint-fmenu'),
           bz: getComputedStyle(b).zIndex, rect: [r.left, r.top, r.right, r.bottom] };
}"""
# What is painted at the centre of every row (not under the bubble): its paint order against the others.
ROW_ORDER = """(skip) => [...document.querySelectorAll('.docs-homescreen-list-item')].map((r, i) => {
  const q = r.getBoundingClientRect(), x = q.left + 40, y = q.top + q.height / 2;
  if (!skip || y < 70 || y >= innerHeight || (x >= skip[0] && x <= skip[2] && y >= skip[1] && y <= skip[3])) return null;
  const h = document.elementFromPoint(x, y);
  return h ? (h.closest('.docs-homescreen-list-item') === r ? 'own' : 'other:' + h.className) : 'nothing';
})"""


def menu_way(page, i, at, want, look):
    """Open row i's ⋮ with the row at y=at: the bubble opens `want`, whole, over the rows it covers."""
    page.mouse.move(W - 5, 140); page.wait_for_timeout(300)
    page.evaluate(OVERFLOW, [i, at]); page.wait_for_timeout(400)
    before = page.evaluate(ROW_ORDER, [0, 0, 0, 0])      # (the window as the menu will find it)
    open_menu(page, i, at)
    h = page.evaluate(BUBBLE_HITS)
    check(h is not None and h["way"] == want, f"BL {look}, {want}: Docs' bubble opens {want} ({h and h['way']})")
    if not h: return
    check(all(h["at"]), f"BL {look}, {want}: the bubble's centre and four corners are the bubble's, not a row's ({h['at']})")
    check(h["bg"].startswith("color(") and "haint-f-" in h["filter"],
          f"BL {look}, {want}: the hovered row keeps its hover colour (bg-other) and its filter ({h['bg'][:30]}, {h['filter'][:24]})")
    check(h["marked"] == 1 and h["rowMarked"] == h["bz"] == "1201" and h["z"] == "1201" and h["pos"] == "relative",
          f"BL {look}, {want}: only the hovered row is lifted, to the bubble's z-index ({h['marked']} marked, {h['rowMarked']}, z {h['z']} {h['pos']})")
    now = page.evaluate(ROW_ORDER, h["rect"])
    check(all(n == "own" for n in now if n), f"BL {look}, {want}: every row not under the bubble still paints its own point ({[n for n in now if n != 'own' and n][:3]})")
    page.keyboard.press("Escape"); page.wait_for_timeout(500)
    g = page.evaluate("[document.querySelectorAll('[data-haint-fmenu]').length, getComputedStyle(document.querySelectorAll('.docs-homescreen-list-item')[%d]).position]" % i)
    check(g == [0, "static"], f"BL {look}, {want}: Esc hides the bubble and the lift goes ({g})")
    after = page.evaluate(ROW_ORDER, [0, 0, 0, 0])
    check(after == before, f"BL {look}, {want}: with the bubble gone the rows paint as they did before")
    # An outside click removes it (Docs does either).
    open_menu(page, i, at)
    check(page.evaluate("document.querySelectorAll('[data-haint-fmenu]').length") == 1, f"BL {look}, {want}: opened again, lifted again")
    page.mouse.click(W - 40, 300); page.wait_for_timeout(500)
    g = page.evaluate("""[document.querySelectorAll('[data-haint-fmenu]').length,
      [...document.querySelectorAll('.jfk-bubble')].filter((x) => x.closest('.docs-homescreen-list-item') && getComputedStyle(x).display !== 'none').length]""")
    check(g == [0, 0], f"BL {look}, {want}: an outside click removes the bubble and the lift ({g})")


# BJ (QA on 1.81.36, #25): an untouched page ran a whole pass about every 10 s (111-185 ms, a long frame each).
# Now an idle whole pass runs only when something that can change a size happened since the last one
# (a picture loading, a resize, a scroll of half a window, a change outside the parts), and the lines
# say what ran and what was skipped.
IMG_IN = """() => { const i = new Image(); i.width = 20; i.height = 26; i.alt = '';
  i.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="26"><rect width="20" height="26" fill="#4285f4"/></svg>');
  document.querySelector('.band .inner').appendChild(i); }"""


def run_idle(ctx, look="dark"):
    state.update(hover="b", look=look)
    page = ctx.new_page()
    page.set_viewport_size({"width": W, "height": H})
    page.goto(HOME)
    page.wait_for_function("(document.querySelector('.haint-hover-tag') || {}).textContent === 'Hover test: b'", timeout=20000)
    settle(page, look)
    page.wait_for_timeout(14000)               # (the stand-in's own pictures load after the first pass: one idle pass is right)
    k = len(hover_lines)
    page.wait_for_timeout(26000)               # untouched: no pointer, no scroll, no key
    idle1 = [l for l in hover_lines[k:] if l and " idle whole ran " in l]
    hover_rows(page, 6.5)                      # (a line is sent only while the pointer moves)
    page.mouse.move(W - 5, 140); page.wait_for_timeout(1500)
    before = [l for l in hover_lines[k:] if l and l.startswith("hover docs b:")]
    page.evaluate(IMG_IN)                      # a picture loads: sizes may have changed with nothing marked
    page.mouse.move(W - 5, 140)
    end, idle2 = time.monotonic() + 18, []
    while time.monotonic() < end and not idle2:
        page.wait_for_timeout(500)
        idle2 = [l for l in hover_lines[k:] if l and " idle whole ran " in l]
    page.wait_for_timeout(13000)               # and nothing more once it has been looked at
    idle3 = [l for l in hover_lines[k:] if l and " idle whole ran " in l]
    page.close()
    return {"idle1": idle1, "before": before, "idle2": idle2, "idle3": idle3}


def check_idle(r):
    check(not r["idle1"], f"BJ: an untouched page runs no idle whole pass in 26 s after its pictures loaded ({r['idle1'][:1]})")
    raf = [l for l in r["before"] if " raf " in l]
    cost = [l for l in r["before"] if " cost first " in l]
    ran = int(cost[0].split(" idle ran ")[1].split()[0]) if cost else 99
    check(cost and ran <= 1 and int(cost[0].split(" skipped ")[1].split()[0]) >= 2,
          f"BJ: in 40 s the pictures' one idle pass ran and the rest were skipped (before: one every 10 s) ({cost[:1]})")
    check(cost and " first " in cost[0] and " b in at " in cost[0] and " | whole " in cost[0] and " | subtree " in cost[0],
          "   and the first pass's cost, when b was in, whole and subtree costs")
    check(len(r["idle2"]) >= 1 and " why " in r["idle2"][0] and "load" in r["idle2"][0],
          f"BJ: a picture loading brings one idle whole pass, saying why ({r['idle2'][:1]})")
    check(len(r["idle3"]) == len(r["idle2"]) == 1, f"BJ: and then no more ({len(r['idle3'])} idle passes after the change)")


# BK (QA on 1.81.36): a frame must never show content Docs added that the look has not been put on. (1) "b"
# keeps "a"'s one filter on html until its first whole pass is done: the look went in (the pre-paint file
# stepped aside) with no body yet, and nothing was filtered. (2) Content added in bulk, more than a
# frame's 12 ms can look at: what is left is hidden until looked at. Filmed at 60 fps (ffmpeg x11grab).
WHITE, LIMIT = 235, 0.05
BULK = """() => { const main = document.querySelector('main'), first = main.firstChild;
  for (let i = 0; i < 120; i++) {
    const b = document.createElement('div'); b.className = 'bulk'; b.style.cssText = 'background:#fff;height:40px;color:#202124;overflow:hidden';
    for (let j = 0; j < 60; j++) { const x = document.createElement('span'); x.textContent = 'cell ' + i + '-' + j; x.style.cssText = 'display:inline-block;width:18px;height:6px'; b.appendChild(x); }
    main.insertBefore(b, first);
  }
  window.__bulkAt = performance.now(); }"""
BULK_STATE = """() => [document.querySelectorAll('[data-haint-fhide]').length, document.querySelectorAll('.bulk[data-haint-fine]').length,
                       document.querySelectorAll('.bulk').length]"""


def white_frames(video, box):
    x, y, w, h = box
    frames = Path(tempfile.mkdtemp()) / "f"; frames.mkdir()
    subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(video), "-vf", f"crop={w}:{h}:{x}:{y},scale={w // 4}:{h // 4}",
                    str(frames / "%04d.png")], check=True)
    out = []
    for f in sorted(frames.glob("*.png")):
        g = Image.open(f).convert("L"); hist = g.histogram()
        out.append(sum(hist[WHITE:]) / (g.width * g.height))
    shutil.rmtree(frames.parent, ignore_errors=True)
    return out


def run_bulk(ctx, look="dark"):
    state.update(hover="b", look=look)
    page = ctx.new_page()
    page.set_viewport_size({"width": W, "height": H})
    page.goto(HOME)
    page.wait_for_function("(document.querySelector('.haint-hover-tag') || {}).textContent === 'Hover test: b'", timeout=20000)
    settle(page, look)
    page.wait_for_timeout(1500)
    box = page.evaluate("[screenX, screenY + outerHeight - innerHeight, innerWidth, innerHeight]")
    box = [max(0, box[0]), max(0, box[1]), box[2] - box[2] % 4, box[3] - box[3] % 4]
    video = OUT / "bulk.mp4"
    rec = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "x11grab", "-framerate", "60",
                            "-video_size", f"{W}x{H + 100}", "-i", os.environ.get("DISPLAY", ":99") + "+0,0",
                            "-c:v", "libx264", "-preset", "ultrafast", "-qp", "0", str(video)], stdin=subprocess.PIPE)
    time.sleep(1.0)
    still = page.evaluate("1")
    t0 = time.monotonic()
    page.evaluate(BULK)
    marks = []
    for _ in range(40):
        marks.append(page.evaluate(BULK_STATE)); page.wait_for_timeout(25)
    page.wait_for_timeout(1500)
    rec.communicate(b"q", timeout=30)
    shares = white_frames(video, box)
    final = page.evaluate(BULK_STATE)
    page.close()
    return {"shares": shares, "marks": marks, "final": final}


def run_gate(ctx, look="dark"):
    """(1): the page's body comes 2.5 s after its head; the look has gone in by then."""
    state.update(hover="b", look=look)
    page = ctx.new_page()
    page.set_viewport_size({"width": W, "height": H})
    page.goto(HOME.replace("/u/0/", "/u/4/"), wait_until="commit")
    seen, end = None, time.monotonic() + 8
    while time.monotonic() < end:
        try: r = page.evaluate("() => [document.documentElement.getAttribute('data-haint-look'), !!document.body, getComputedStyle(document.documentElement).filter]")
        except Exception: page.wait_for_timeout(40); continue
        if r[1]: break
        if r[0]: seen = r; break
        page.wait_for_timeout(40)
    page.wait_for_function("document.querySelectorAll('[data-haint-fine]').length > 5", timeout=15000)
    after = page.evaluate("getComputedStyle(document.documentElement).filter")
    page.close()
    return {"seen": seen, "after": after}


def check_bk(g, b):
    s = g["seen"]
    check(bool(s) and not s[1] and "haint-" in s[2],
          f"BK: the look is in before the body is: html carries a's one filter meanwhile ({s})")
    check(g["after"] == "none", f"BK: and "
          f"b's first whole pass takes it off, in the same task ({g['after']})")
    sh = b["shares"]
    top = max(sh) if sh else 1
    check(len(sh) > 40 and top <= LIMIT, f"BK: filmed at 60 fps, {len(sh)} frames: none shows added content in Docs' own white (worst {top:.3f} of the window near white; limit {LIMIT}; without the fix 0.15)")
    held = [m for m in b["marks"] if m[0] > 0]
    check(held and b["final"][0] == 0 and b["final"][1] == b["final"][2],
          f"BK: the 120 added boxes were held back while the frame's time ran out, and all are looked at now ({len(held)} samples with hidden boxes; final {b['final']})")


# BG and BH (QA on 1.81.36): boxes the look splits or measures, on a plain page.
# BG: a big box (split: an absolute child escapes it) with its own background image keeps it; a big box with
#     its colour alone, whose page sets background-size/position/repeat/origin, is covered by its fill all over.
# BH: a z-index pop-up in a small row (placed where it would be in the flow, so the row's filter does not move
#     it) is kept whole only when nothing is painted between it and the row: a scrim with pointer-events none
#     counts (A; B is the control, no scrim); a pop-up outside the window is not kept for good unchecked
#     (C, scrolled into the window with a cover over it later).
TILE = "data:image/svg+xml," + urllib.parse.quote('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#fbbc04"/></svg>')
def boxes_page():
  esc = '<b class="esc" style="position:absolute;left:12px;top:%dpx;width:20px;height:20px;background:#d93025"></b>'
  return f"""<!doctype html><html><head><title>Google Docs</title><style>
body {{ margin: 0; font: 14px Arial, sans-serif; color: #3c4043; background: #fff; min-height: 2300px; }}
.holder {{ position: relative; margin: 0; }}
.big {{ width: 1000px; height: 260px; position: static; box-sizing: border-box; }}
.big.img {{ background-color: #fff; background-image: url("{TILE}"); background-size: 40px 40px; background-repeat: no-repeat; background-position: 20px 20px; }}
.big.col {{ background-color: #e8f0fe; background-size: 10px 10px; background-repeat: no-repeat; background-position: 5px 5px; background-origin: content-box; padding: 30px; }}
.zrow {{ width: 600px; height: 50px; background: #fff; position: static; }}
.pop {{ position: absolute; z-index: 5; width: 80px; height: 30px; background: #1a73e8; }}
.scrim, .cover {{ position: absolute; z-index: 1; left: 0; width: 700px; height: 70px; background: rgba(0,0,0,.2); pointer-events: none; }}
</style></head><body><div class="holder">
<div class="big img"><span>one</span>{esc % 10}</div>
<div class="big col"><span>two</span>{esc % 10}</div>
<div class="zrow za"><span>A</span><i class="pop"></i></div><div class="scrim" style="top:520px"></div>
<div style="height:150px"></div>
<div class="zrow zb"><span>B</span><i class="pop"></i></div>
<div style="height:150px"></div>
<div class="zrow zc"><span>C</span><i class="pop"></i></div><div class="cover" style="top:920px"></div>
</div></body></html>"""


def run_boxes(ctx, look="dark"):
    state.update(hover="b", look=look)
    page = ctx.new_page()
    page.set_viewport_size({"width": W, "height": H})
    page.goto(HOME.replace("/u/0/", "/u/5/"))
    page.wait_for_function("(document.querySelector('.haint-hover-tag') || {}).textContent === 'Hover test: b'", timeout=20000)
    settle(page, look)
    page.wait_for_timeout(800)
    for _ in range(2):                  # a second and a third pass at the boxes: the first one's choices must hold
        page.evaluate("document.querySelectorAll('.big').forEach((b) => b.classList.toggle('again'))"); page.wait_for_timeout(500)
    r = page.evaluate("""() => {
      const q = (s) => document.querySelector(s), cs = (s) => getComputedStyle(q(s)), mark = (s) => [q(s).getAttribute('data-haint-fine'), q(s).getAttribute('data-haint-fill')];
      return { img: cs('.big.img').backgroundImage.slice(0, 40), imgMark: mark('.big.img'), col: [cs('.big.col').backgroundSize, cs('.big.col').backgroundPosition,
               cs('.big.col').backgroundRepeat, cs('.big.col').backgroundOrigin], colMark: mark('.big.col'), a: mark('.za'), b: mark('.zb'), c: mark('.zc') }; }""")
    # The fill covers its box: the colour at its corners and its middle is the same (no tile of the page's size).
    box = page.evaluate("(() => { const r = document.querySelector('.big.col').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()")
    page.screenshot(path=str(OUT / f"boxes-{look}.png"))
    im = Image.open(OUT / f"boxes-{look}.png").convert("RGB")
    pts = [(box[0] + 3, box[1] + 3), (box[0] + box[2] - 4, box[1] + 3), (box[0] + 3, box[1] + box[3] - 4), (box[0] + box[2] / 2, box[1] + box[3] / 2)]
    r["col_px"] = [im.getpixel((int(x), int(y))) for x, y in pts]
    # BS (QA on 1.81.37): C's pop-up is outside the window, so its row is tried again at every pass; the cost line
    # says how many boxes were tried again only for that, and the time they took.
    n = len(hover_lines)
    for _ in range(3): page.evaluate("document.querySelector('.holder').classList.toggle('again2')"); page.wait_for_timeout(300)
    hover_rows(page, 6)
    r["cost"] = [l for l in hover_lines[n:] if l and "cost first" in l]
    # C: the pop-up's place scrolled into the window, then a change at its parent: looked at again
    page.evaluate("scrollTo(0, 700)"); page.wait_for_timeout(300)
    page.evaluate("document.querySelector('.holder').classList.add('again')"); page.wait_for_timeout(600)
    r["c_after"] = page.evaluate("document.querySelector('.zc').getAttribute('data-haint-fine')")
    page.close()
    return r


def check_boxes(r):
    check(r["img"].startswith("url(") and r["imgMark"][1] is None,
          f"BG: a box with its own background image keeps it at the second and third pass, no fill on it ({r['img'][:20]}, marks {r['imgMark']})")
    check(r["colMark"][1] is not None and r["col"] == ["auto", "0px 0px", "repeat", "padding-box"],
          f"BG: a fill does not take the page's background-size/position/repeat/origin ({r['col']})")
    px = r["col_px"]
    check(all(max(abs(a - b) for a, b in zip(px[0], p)) <= 2 for p in px[1:]),
          f"BG: and covers its box, corners and middle the same colour ({px})")
    check(r["a"][0] is None, f"BH: a z-index pop-up with a pointer-events none scrim over it (painted between it and its row) is not kept whole ({r['a']})")
    check(r["b"][0] is not None, f"BH: the control, no scrim, stays whole ({r['b']})")
    import re
    un = [int(m.group(1)) for l in r["cost"] for m in [re.search(r" unseen retried (\d+) (\d+) ms", l)] if m]
    check(bool(un) and max(un) >= 3 and all(len(l) <= 250 for l in r["cost"]),
          f"BS: the cost line counts the boxes tried again only because their pop-up was outside the window, and their ms ({un}; {[l[-40:] for l in r['cost']][:2]})")
    check(r["c"][0] is not None and r["c_after"] is None,
          f"BH: a pop-up outside the window is not kept for good unchecked: once in the window, with a cover over it, the row is split ({r['c']} -> {r['c_after']})")

    # BM (logs only): a flip (C above, whole then split) is followed by a look line: the hovered row's and the
    # bubble's computed colour and filter and our marks, same counter, 250 characters at most.
    flips = [l for l in hover_lines if l and "split flip" in l and "look |" not in l]
    looks = [l for l in hover_lines if l and "/30 look | row " in l and " | bubble " in l]
    check(bool(flips) and bool(looks) and all(len(l) <= 250 for l in looks),
          f"BM: each flip has its look line, hovered row and bubble ({len(flips)} flips, {len(looks)} look lines)")

# BT: the Closure-placed bubble must stay next to its trigger, with the same offsetParent, while it is shown, and
# the marks must be those of the page before the menu plus the one lift on the row.
CLOSURE_MARKS = """(i) => {
  const els = [...document.querySelectorAll('.gb_Za, .docs-homescreen-itemholder-content, .docs-homescreen-itemholder-content *')].filter((e) => !e.closest('.jfk-bubble'));
  const A = ['fine', 'fill', 'fpse', 'fmenu', 'flift', 'fhide'], m = {};
  els.forEach((e, k) => { const t = A.filter((a) => e.hasAttribute('data-haint-' + a)).map((a) => a + '=' + e.getAttribute('data-haint-' + a)); if (t.length) m[k] = t.join('|'); });
  const b = [...document.querySelectorAll('.jfk-bubble')].find((x) => x.closest('.docs-homescreen-list-item') && getComputedStyle(x).display !== 'none');
  return { m, row: els.indexOf(document.querySelectorAll('.docs-homescreen-list-item')[i]), n: els.length,
           anc: b ? els.map((e, k) => (e.contains(b) ? k : -1)).filter((k) => k >= 0) : [] };
}"""
CLOSURE_SAMPLE = """() => {
  const b = [...document.querySelectorAll('.jfk-bubble')].find((x) => x.closest('.docs-homescreen-list-item') && getComputedStyle(x).display !== 'none');
  if (!b) return null;
  const r = b.getBoundingClientRect(), row = b.closest('.docs-homescreen-list-item');
  const part = row.closest('[data-haint-fine]');       // (the row, or the box above it that carries our filter)
  return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, op: name(b.offsetParent), filter: part ? getComputedStyle(part).filter : 'none', show: window.__show,
           way: b.getAttribute('data-way'), opacity: getComputedStyle(b).opacity, rect: [r.left, r.top, r.right, r.bottom] };
}"""


def marks_diff(before, during):
    """Elements whose marks differ between the page before the menu and now: (their indexes, what each gained, what each lost)."""
    b, d = before["m"], during["m"]
    keys = sorted(int(k) for k in set(b) | set(d) if b.get(k) != d.get(k))
    tok = lambda m, k: set((m.get(str(k)) or "").split("|")) - {""}
    return keys, {k: tok(d, k) - tok(b, k) for k in keys}, {k: tok(b, k) - tok(d, k) for k in keys}


def closure_menu(page, i, at, want, look, big=False):
    tag = f"BT {look}, row {i} {want}"+(" (big list)" if big else "")
    page.mouse.move(W - 5, 140); page.wait_for_timeout(300)
    x, y = page.evaluate(OVERFLOW, [i, at])
    page.wait_for_timeout(500)
    page.mouse.move(300, y, steps=3); page.wait_for_timeout(1200)
    before = page.evaluate(CLOSURE_MARKS, i)
    page.evaluate("window.__flips = []")
    page.mouse.click(x, y)
    samples = []
    for ms in (100, 900):                       # +100 ms, +1 s
        page.wait_for_timeout(ms); samples.append(page.evaluate(CLOSURE_SAMPLE))
    during = page.evaluate(CLOSURE_MARKS, i)
    s0 = samples[0]
    if not s0:
        check(False, f"{tag}: Docs' bubble opened ({s0})"); return
    check(s0["way"] == want, f"{tag}: Docs' bubble opens {want} ({s0['way']})")
    # Hover changes: onto the menu's first item, onto another row far from the bubble, back onto the row.
    for (hx, hy) in ((s0["rect"][0] + 60, s0["rect"][1] + 30), (300, 420), (300, y)):
        page.mouse.move(hx, hy, steps=3); page.wait_for_timeout(500)
        samples.append(page.evaluate(CLOSURE_SAMPLE))
    live = [s for s in samples if s]
    check(len(live) == len(samples), f"{tag}: the bubble stays open through the hover changes ({len(live)} of {len(samples)} samples)")
    if not live: return
    L, T = s0["show"]["L"], s0["show"]["T"]
    off = [round(max(abs(s["x"] - L), abs(s["y"] - T)), 1) for s in live]
    check(all(o <= 2 for o in off), f"{tag}: the bubble is where Closure's math puts it, next to its trigger, at +100 ms, +1 s and after hover changes (off by {off} px)")
    drift = [round(max(abs(s["x"] - live[0]["x"]), abs(s["y"] - live[0]["y"])), 1) for s in live]
    check(all(d <= 1 for d in drift), f"{tag}: no drift between samples ({drift})")
    ops = {s["op"] for s in live} | {s0["show"]["op"]}
    check(len(ops) == 1, f"{tag}: the bubble's offsetParent never changes ({sorted(ops)})")
    check(all("haint-f-" in s["filter"] for s in live), f"{tag}: the row keeps our filter (its own or its part's) while the menu is open ({[s['filter'][:18] for s in live]})")
    keys, added, lost = marks_diff(before, during)
    check(len(keys) == 1 and keys[0] in during["anc"] and added[keys[0]] == {"fmenu=1201"} and not lost[keys[0]],
          f"{tag}: the marks while the menu is open are those before it plus the one lift, on the box that holds the bubble and our filter (changed {keys[:6]}, +{[sorted(v) for v in added.values()][:3]} -{[sorted(v) for v in lost.values()][:3]})")
    flips = page.evaluate("window.__flips")
    check(not [f for f in flips if f[1] == "removed"], f"{tag}: while the menu is open no filter, fill or lift of a box goes off, not even for a moment ({[f for f in flips if f[1] == 'removed'][:3]})")
    # Esc, then again with an outside click: the lift goes, the marks are as before.
    for how in ("Esc", "outside"):
        if how == "Esc": page.keyboard.press("Escape")
        else: page.mouse.click(W - 20, 300)
        page.wait_for_timeout(600)
        after = page.evaluate(CLOSURE_MARKS, i)
        keys, added, lost = marks_diff(before, after)
        check(not keys and page.evaluate("document.querySelectorAll('[data-haint-fmenu]').length") == 0,
              f"{tag}, {how}: the lift is gone and the marks are as before (changed {keys[:6]})")
        if how == "Esc":
            page.mouse.move(300, y, steps=3); page.wait_for_timeout(600)
            page.mouse.click(x, y); page.wait_for_timeout(700)

def closure_grow(page, i, at, look):
    """BT, fix 2's invariant: rows load into the open menu's own list, so its boxes would no longer be small and a pass
    would split them (the filter off, the offsetParent moved); while the bubble is shown the decision is kept."""
    tag = f"BT {look}, row {i}, rows loaded into the list while the menu is open"
    page.mouse.move(W - 5, 140); page.wait_for_timeout(300)
    x, y = page.evaluate(OVERFLOW, [i, at])
    page.wait_for_timeout(500)
    page.mouse.move(300, y, steps=3); page.wait_for_timeout(1200)
    page.mouse.click(x, y); page.wait_for_timeout(700)
    s = [page.evaluate(CLOSURE_SAMPLE)]
    page.evaluate("grow()")
    for ms in (600, 1500):
        page.wait_for_timeout(ms); s.append(page.evaluate(CLOSURE_SAMPLE))
    if not all(s):
        check(False, f"{tag}: the bubble stays open ({s})"); return
    L, T = s[0]["show"]["L"], s[0]["show"]["T"]
    off = [round(max(abs(v["x"] - L), abs(v["y"] - T)), 1) for v in s]
    check(all(o <= 2 for o in off), f"{tag}: the bubble stays next to its trigger (off by {off} px)")
    check(len({v["op"] for v in s} | {s[0]["show"]["op"]}) == 1 and all("haint-f-" in v["filter"] for v in s),
          f"{tag}: the same offsetParent and our filter ({sorted({v['op'] for v in s})}, {[v['filter'][:16] for v in s]})")
    page.keyboard.press("Escape"); page.mouse.click(W - 20, 300); page.wait_for_timeout(600)

def closure_new(page, look):
    """BT, fix 1: a row that comes in with its menu open has no decision yet. Its boxes are decided with the bubble in
    them: whole, lifted (the order against the header stays the bubble's own), the bubble where Closure put it."""
    tag = f"BT {look}, a new row with its menu already open"
    page.evaluate("scrollTo(0, document.body.scrollHeight)"); page.wait_for_timeout(800)
    page.evaluate("window.__flips = []")
    page.evaluate("showNew()")
    samples = []
    for ms in (100, 900):
        page.wait_for_timeout(ms); samples.append(page.evaluate(CLOSURE_SAMPLE))
    marks = page.evaluate(CLOSURE_MARKS, 0)
    page.mouse.move(300, 300, steps=3); page.wait_for_timeout(500); samples.append(page.evaluate(CLOSURE_SAMPLE))
    if not all(samples):
        check(False, f"{tag}: the bubble is shown ({samples})"); return
    L, T = samples[0]["show"]["L"], samples[0]["show"]["T"]
    off = [round(max(abs(v["x"] - L), abs(v["y"] - T)), 1) for v in samples]
    check(all(o <= 2 for o in off), f"{tag}: the bubble is next to its trigger (off by {off} px)")
    check(len({v["op"] for v in samples}) == 1, f"{tag}: its offsetParent does not change ({sorted({v['op'] for v in samples})})")
    held = [k for k in marks["anc"] if "fine=" in (marks["m"].get(str(k)) or "")]
    lifted = [k for k in marks["anc"] if "fmenu=1201" in (marks["m"].get(str(k)) or "")]
    check(len(held) == 1 and held == lifted, f"{tag}: the box that holds the bubble carries our filter and the one lift ({held}, {lifted})")
    flips = page.evaluate("window.__flips")
    gone = [f for f in flips if f[3] and f[1] == "removed"]
    check(not gone, f"{tag}: decided once, whole: no filter or lift goes on and then off again ({gone[:3]})")
    page.keyboard.press("Escape"); page.wait_for_timeout(500)


def run_closure(ctx, look, variant="6"):
    state.update(hover="b", look=look)
    page = ctx.new_page()
    page.set_viewport_size({"width": W, "height": H})
    page.goto(HOME.replace("/u/0/", f"/u/{variant}/"))
    page.wait_for_function("(document.querySelector('.haint-hover-tag') || {}).textContent === 'Hover test: b'", timeout=20000)
    settle(page, look)
    page.wait_for_timeout(2500)
    page.evaluate("scrollTo(0, 3 * innerHeight)"); page.wait_for_timeout(800)    # the list scrolled 3 screens,
    page.evaluate("loadMore()"); page.wait_for_timeout(1500)                       # then its next rows added
    n = len(hover_lines)
    for i in ((44, 90) if variant == "6" else (44,)):                              # 40+ rows down; one added after the scroll
        closure_menu(page, i, 150, "down", look, variant == "7")
        closure_menu(page, i, 700, "up", look, variant == "7")
    if variant == "6":
        closure_grow(page, 44, 150, look)
        n2 = len(hover_lines)
        closure_new(page, look)
    mine_all = [l for l in hover_lines[n:] if l and l.startswith("hover docs b:")]
    mine = [l for l in hover_lines[n:n2 if variant == "6" else len(hover_lines)] if l and l.startswith("hover docs b:")]   # (before the new row: placed a task after it shows)
    for l in mine_all:
        if any(k in l for k in ("split", "error", "bubble", "uncovered", "cost")): print("  " + l[:240], flush=True)
    # The diagnostics (QA on 1.81.37): three lines for each bubble shown, 30 a page at most, structure only.
    bub = [l for l in mine if l.startswith("hover docs b: bubble ") and not l.startswith("hover docs b: bubble kept")]
    kept = [l for l in mine_all if l.startswith("hover docs b: bubble kept")]
    shown = [l for l in bub if l.startswith("hover docs b: bubble show ")]
    check(len(shown) >= (9 if variant == "6" else 4) and all(sum(l.startswith(f"hover docs b: bubble {w} ") for l in bub) >= len(shown) - 1 for w in ("+300ms", "+1s")) and len(bub) <= 30,
          f"BT {look} ({variant}): bubble lines at show, +300 ms and +1 s ({len(shown)} shows, {len(bub)} lines of 30 at most)")
    check(all(len(l) <= 250 and "Draft" not in l and "\"" not in l for l in mine), f"BT {look} ({variant}): the lines hold names, not text (250 characters at most)")
    check(all(" drift 0,0 " in l for l in bub if " | op " in l), f"BT {look} ({variant}): the lines show no drift ({[l.split(' | ')[4] for l in bub if ' | op ' in l][:6]})")
    check(not [l for l in mine if "uncovered" in l], f"BT {look} ({variant}): no row left uncovered after a click")
    if variant == "6":
        check(len(kept) == 1 and "list-container whole" in kept[0], f"BT {look}: one line says the decision for the list's box was kept while rows loaded ({kept})")
    page.close()



class Docs(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        path = urllib.parse.urlparse(self.path).path
        if path.startswith("/document/u/4"):
            page = home_page(False).encode()
            cut = page.index(b"<body>")
            self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8"); self.end_headers()
            try:
                self.wfile.write(page[:cut]); self.wfile.flush(); time.sleep(2.5); self.wfile.write(page[cut:])
            except OSError: pass
            return
        b = (boxes_page() if path.startswith("/document/u/5") else menu_page() if path.startswith("/document/u/3") else closure_page(path.startswith("/document/u/7")) if path.startswith(("/document/u/6", "/document/u/7")) else deep_page() if path.startswith("/document/u/2")
             else home_page(path.startswith("/document/u/1"))).encode() \
            if path.startswith(("/document/u/0", "/document/u/1", "/document/u/2", "/document/u/3", "/document/u/5", "/document/u/6", "/document/u/7")) else b""
        self.send_response(200 if b else 404); self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)

    def log_message(self, *a): pass


def serve(handler, port, tls=None):
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
    srv.daemon_threads = True
    if tls: srv.socket = tls.wrap_socket(srv.socket, server_side=True)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def addon(dest):
    shutil.copytree(ROOT / "assets/paper-ext", dest)
    for f in dest.rglob("*"):
        if f.suffix in (".js", ".json"): f.write_text(f.read_text().replace("@@PORT@@", str(PANEL_PORT)))
    (dest / "CLAUDE.md").unlink(missing_ok=True)
    return dest


def settle(page, look):
    state["look"] = look
    page.wait_for_function(f"document.documentElement.getAttribute('data-haint-look') === '{look}'", timeout=15000)
    page.wait_for_timeout(1200)


def shoot(page, mode, look, name):
    f = OUT / f"{mode}-{look}-{name}.png"
    page.screenshot(path=str(f))
    return f


def diff(fa, fb):
    a, b = Image.open(fa).convert("RGB"), Image.open(fb).convert("RGB")
    d = ImageChops.difference(a, b).convert("L")   # (luma of the difference: a few levels at text edges)
    d.paste(0, (0, 0, 160, 32))                        # (the tag names the mode: "a" or "b")
    hist = d.histogram()
    over = sum(hist[LEVEL + 1:]) / (a.width * a.height)
    worst = max(i for i, n in enumerate(hist) if n) if any(hist) else 0
    d.point(lambda x: 255 if x > LEVEL else 0).save(OUT / (fa.stem.replace("a-", "diff-", 1) + ".png"))
    return over, worst


STRUCTURE = """() => {
  const vw = innerWidth * innerHeight, f = (e) => getComputedStyle(e).filter;
  const parts = [...document.querySelectorAll('body *')].filter((e) => /haint-(paper|dark|f-)/.test(f(e)));
  const big = parts.map((e) => e.getBoundingClientRect()).map((r) => r.width * r.height / vw);
  const row = document.querySelectorAll('.row')[8];
  const rowPart = parts.find((p) => p.contains(row));
  return { html: f(document.documentElement), parts: parts.length, biggest: Math.max(0, ...big),
           band: getComputedStyle(document.querySelector('.band')).backgroundImage, bandFilter: f(document.querySelector('.band')),
           head: getComputedStyle(document.querySelector('.listhead')).zIndex,
           rowPart: rowPart ? rowPart.getBoundingClientRect().height : 0,
           tag: (document.querySelector('.haint-hover-tag') || {}).textContent || '' };
}"""


# Marks on the page as a frame starts after a click or a pointerover (the last one), and now.
FIRST = """() => {
  window.__snap = () => [...document.querySelectorAll('[data-haint-fine],[data-haint-fill],[data-haint-fpse],[data-haint-flift]')]
    .map((e) => e.tagName + '.' + e.className + '=' + ['fine', 'fill', 'fpse', 'flift'].map((k) => e.getAttribute('data-haint-' + k)).join('/')).join('|');
  if (window.__firstOn) return;
  window.__firstOn = true;
  for (const t of ['click', 'pointerover']) addEventListener(t, () => requestAnimationFrame(() => { window.__first = window.__snap(); }), true);
}"""
CENTER = """(sel) => { const e = document.querySelector(sel); e.scrollIntoView({ block: 'center' });
  const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }"""
ROWS2 = """() => [...document.querySelectorAll('.list2 .row')].map((r) => [r.className, r.getAttribute('data-haint-fine'),
  r.getAttribute('data-haint-fill'), r.getAttribute('data-haint-fpse')])"""


def rows2_shots(page, mode, look, shots, first):
    page.evaluate(FIRST)
    for name, sel in (("st-hovered", ".list2 .st"), ("move-hovered", ".list2 .move")):
        page.mouse.move(W - 5, 140); page.wait_for_timeout(200)
        x, y = page.evaluate(CENTER, sel)
        page.wait_for_timeout(300)
        page.mouse.move(x - 150, y, steps=3); page.wait_for_timeout(600)
        first[(look, name)] = page.evaluate("[window.__first, window.__snap()]")
        shots[(mode, look, name)] = shoot(page, mode, look, name)
    x, y = page.evaluate(CENTER, ".list2 .move .more")
    page.wait_for_timeout(300)
    page.mouse.click(x, y); page.wait_for_timeout(600)
    first[(look, "picked")] = page.evaluate("[window.__first, window.__snap()]")
    shots[(mode, look, "picked")] = shoot(page, mode, look, "picked")
    page.evaluate("""() => { for (const x of document.querySelectorAll('.row.picked')) x.classList.remove('picked');
                             document.querySelector('.menu2').classList.remove('open'); }""")
    page.mouse.move(W - 5, 140); page.wait_for_timeout(300)


def hover_rows(page, seconds):
    end = time.monotonic() + seconds
    y = 0
    while time.monotonic() < end:
        page.mouse.move(400, 420 + (y % 6) * 52, steps=4)
        y += 1
        page.wait_for_timeout(120)


def run_mode(ctx, mode, shots, first):
    state.update(hover=mode, look="paper")
    page = ctx.new_page()
    page.set_viewport_size({"width": W, "height": H})
    page.goto(HOME)
    page.wait_for_function("(document.querySelector('.haint-hover-tag') || {}).textContent === 'Hover test: " + mode + "'", timeout=20000)
    for look in ("paper", "dark"):
        settle(page, look)
        page.mouse.move(W - 5, 140)
        page.evaluate("scrollTo(0, 0)"); page.wait_for_timeout(400)
        shots[(mode, look, "top")] = shoot(page, mode, look, "top")
        page.evaluate("scrollTo(0, 700)"); page.wait_for_timeout(400)
        shots[(mode, look, "scrolled")] = shoot(page, mode, look, "scrolled")
        page.mouse.move(400, 420); page.wait_for_timeout(500)
        shots[(mode, look, "hovered")] = shoot(page, mode, look, "hovered")
        rows2_shots(page, mode, look, shots, first)
    s = page.evaluate(STRUCTURE)
    s["rows2"] = page.evaluate(ROWS2)
    # The page with rows in its flow: its sticky header, scrolled over them.
    page.goto(HOME.replace("/u/0/", "/u/1/"))
    page.wait_for_function("(document.querySelector('.haint-hover-tag') || {}).textContent === 'Hover test: " + mode + "'", timeout=20000)
    page.wait_for_timeout(1500)
    page.mouse.move(W - 5, 140)
    page.evaluate("scrollTo(0, 700)"); page.wait_for_timeout(600)
    shots[(mode, "dark", "flow-scrolled")] = shoot(page, mode, "dark", "flow-scrolled")
    s["flowHead"] = page.evaluate("getComputedStyle(document.querySelector('.listhead')).zIndex")
    k = len(snaps)                      # (this page's snapshots: its rest can come within 2.5 s)
    page.goto(HOME)
    page.wait_for_timeout(2500)
    page.evaluate("scrollTo(0, 300)")
    n = len(hover_lines)
    hover_rows(page, 6.5)
    page.mouse.move(W - 5, 140)
    page.wait_for_timeout(1500)
    # The snapshot's hover and menu moments (QA on 1.81.33, A1): a row held 1.5 s, then a ⋮'s menu.
    x, y = page.evaluate(CENTER, ".list .row:nth-child(12)")
    page.mouse.move(x, y, steps=3); page.wait_for_timeout(1500)
    x, y = page.evaluate(CENTER, ".list2 .move .more")
    page.mouse.click(x, y); page.wait_for_timeout(900)
    page.keyboard.press("Escape"); page.mouse.move(W - 5, 140); page.wait_for_timeout(500)
    s["snaps"] = snaps[k:]
    if mode == "b":
        k = len(snaps)
        page.goto(HOME.replace("/u/0/", "/u/2/"))
        page.wait_for_timeout(4000)
        x, y = page.evaluate(CENTER, ".list .row:nth-child(12)")
        page.mouse.move(x, y, steps=3); page.wait_for_timeout(1500)
        x, y = page.evaluate(CENTER, ".list .row:nth-child(12) .more")
        page.mouse.click(x, y); page.wait_for_timeout(900)
        page.keyboard.press("Escape"); page.mouse.move(W - 5, 140); page.wait_for_timeout(500)
        s["deep"] = snaps[k:]
    lines = [l for l in hover_lines if l and l.startswith(f"hover docs {mode}:")]
    for l in lines: print(f"  {mode}: {l}", flush=True)
    page.close()
    return s, lines


# The stand-in's words, links and pictures: none may be in a snapshot (structure only).
WORDS = ["Draft", "Rename", "Remove", "Recent documents", "Start a new", "Search", "Open in new tab", "Docs", "More", "data:", "svg", "Untitled"]


def check_snaps(sn):
    for kind, t in sn.items(): (OUT / f"snapshot-{kind}.txt").write_text(t)
    for kind, t in sorted(sn.items()): print(f"  snapshot {kind}: {len(t)} characters\n    " + "\n    ".join(t.split("\n")[:8]), flush=True)
    check(sorted(sn) == ["hover", "menu", "rest"], f"6. the snapshot's three moments reach the panel by themselves (QA on 1.81.33, A1) ({sorted(sn)})")
    check(not refused, f"6. none was refused by the real panel's limits and rules (1.81.36, report #24) ({refused[:3]})")
    for kind, t in sn.items():
        lines = t.split("\n")
        n = next((int(l.split()[0]) for l in lines[:60] if l.endswith(" ms") and " elements, " in l), 10**6)
        deep = max((int(l.split()[0]) for l in lines if l.split()[0].isdigit() and " elements, " not in l), default=99)
        said = [w for w in WORDS if w in t]
        check(n <= 600 and deep <= 17 and len(t) <= 40000 and not said,
              f"   {kind}: within the caps ({n} elements, depth {deep}, {len(t)} characters), no words of the page ({said})")
    check(all("kept: cut no" in t for t in sn.values()), "   nothing cut on the stand-in (kept: cut no)")
    rest = sn.get("rest", "")
    check(any(" like these | " in l and "div.row " in l for l in rest.split("\n")), "   rows: the first 3 in full, then one line for the rest")
    check("row hovered: body > " in sn.get("hover", "") and "the pointer's)" in sn.get("hover", ""),
          "   hover: the row named by its path, and kept in full where it sits")
    m = sn.get("menu", "")
    check("menu (" in m and "div.menu2.open" in m and "at centre: div" in m and "(in the menu)" in m and "clicked: body > " in m,
          "   menu: its path, its box, what's at its centre and corners, what was clicked")


def check_deep(sn):
    """A5: the deep stand-in's moments keep what matters past the caps (QA on 1.81.34)."""
    for kind, t in sn.items(): (OUT / f"snapshot-deep-{kind}.txt").write_text(t)
    for kind, t in sorted(sn.items()): print(f"  deep {kind}: {len(t)} characters\n    " + "\n    ".join(l for l in t.split("\n") if l.startswith(("kept:", "row hovered", "clicked"))), flush=True)
    check(sorted(sn) == ["hover", "menu", "rest"], f"7. deep stand-in (A5): the three moments ({sorted(sn)})")
    for kind, t in sorted(sn.items()):
        lines = t.split("\n")
        rows = [l for l in lines if l.split(" ", 1)[0].isdigit() and int(l.split()[0]) >= 22 and " div.row" in l and "@" in l]
        said = [w for w in WORDS + ["Item"] if w in t]
        kept = next((l for l in lines if l.startswith("kept: ")), "")
        check(len(rows) >= 3 and kept.startswith("kept: cut yes") and "rows at depth 22" in kept and len(t) <= 40000 and not said
              and "[cut at" not in t and any(l.endswith(" inside, hidden") for l in lines),
              f"   deep {kind}: the list's rows whole at depth 22 past the caps ({len(rows)}), cut named, the hidden menu one line, no words ({kept}; {said})")
    h = sn.get("hover", "").split("\n")
    at = next((i for i, l in enumerate(h) if l.endswith("the pointer's)")), -1)
    check(at > 0 and h[at + 1].startswith("22 div.row") and any(l.startswith("23 button.more") for l in h[at + 2:at + 8]),
          "   deep hover: the hovered row named, written and its insides (its ⋮) in full")
    m = sn.get("menu", "").split("\n")
    at = next((i for i, l in enumerate(m) if l.startswith("22 div.row.picked ")), -1)
    inside = [l.split(" ", 2)[1] for l in m[at + 1:at + 9] if l.startswith("23 ") and not l.startswith("23 (")]
    check(at > 0 and inside[:5] == ["img.pic", "span.title", "span.owner", "span.date", "button.more"]
          and "menu at depth 0" in "\n".join(m) and any(l.startswith("clicked: body > ") and "button.more" in l for l in m),
          f"   deep menu: the clicked row (its class changed by the click) and its ⋮ (the trigger) in full ({inside})")
    at = next((i for i, l in enumerate(m) if l.startswith("0 div.menu2.open ")), -1)
    check(at > 0 and all(l.startswith("1 div ") for l in m[at + 1:at + 4]), "   deep menu: the open menu and its items in full, at body's end")


def main():
    tmp = Path(tempfile.mkdtemp())
    subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=docs.google.com",
                    "-addext", "subjectAltName=DNS:docs.google.com", "-keyout", str(tmp / "k.pem"), "-out", str(tmp / "c.pem")],
                   check=True, capture_output=True)
    tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); tls.load_cert_chain(tmp / "c.pem", tmp / "k.pem")
    docs = serve(Docs, 0, tls)
    serve(Panel, PANEL_PORT)
    ext = addon(tmp / "ext")
    shots = {}
    with sync_playwright() as p:
        kw = {"executable_path": os.environ["HAINT_CHROME"]} if os.environ.get("HAINT_CHROME") else {}
        ctx = p.chromium.launch_persistent_context(str(tmp / "prof"), headless=False, ignore_https_errors=True, **kw,
            viewport={"width": W, "height": H},
            args=[f"--disable-extensions-except={ext}", f"--load-extension={ext}", "--no-sandbox", "--no-first-run",
                  f"--host-resolver-rules=MAP docs.google.com 127.0.0.1:{docs.server_address[1]}", "--ignore-certificate-errors",
                  "--no-proxy-server", "--window-position=0,0", f"--window-size={W},{H + 100}"])
        if os.environ.get("HAINT_ONLY") == "closure":      # (a quick run of BT alone)
            for look in ("paper", "dark"):
                for v in ("6", "7"): run_closure(ctx, look, v)
            ctx.close()
            print("FAILED: " + "; ".join(fails) if fails else "all passed")
            sys.exit(1 if fails else 0)
        n = len(hover_lines)
        sa, la = run_mode(ctx, "a", shots, {})
        fb = {}
        sb, lb = run_mode(ctx, "b", shots, fb)
        mn = run_menu(ctx)
        mn["page"].close()
        idle = run_idle(ctx)
        gate = run_gate(ctx)
        bulk = run_bulk(ctx)
        boxes = run_boxes(ctx)
        for look in ("paper", "dark"):
            for v in ("6", "7"): run_closure(ctx, look, v)
        ctx.close()
    print("  a:", json.dumps(sa)); print("  b:", json.dumps(sb))
    check(sa["html"].startswith("url") and sa["parts"] == 0, f"a: one filter on html (control) ({sa['html']}, {sa['parts']} parts)")
    check(sb["html"] == "none" and sb["parts"] >= 20, f"2. b: no filter on html, the look in parts ({sb['html']}, {sb['parts']} parts)")
    check(sb["biggest"] <= 0.125 + 1e-3, f"   every part at most an eighth of the window (biggest {sb['biggest']:.3f})")
    check(0 < sb["rowPart"] <= 60, f"   a row is its own part ({sb['rowPart']:.0f} px tall)")
    check(sb["bandFilter"] == "none" and sb["band"].startswith("linear-gradient(rgb(39, 40, 41)"),
          f"   the band split, its grey given directly, over its own (still readable) ({sb['band']})")
    check(sb["head"] == "auto" and sb["flowHead"] == "1",
          f"   the sticky header lifted only over rows from the page's flow ({sb['head']} over positioned rows, {sb['flowHead']} over the others)")
    for look in ("paper", "dark"):
        for name in ("top", "scrolled", "hovered", "st-hovered", "move-hovered", "picked") + (("flow-scrolled",) if look == "dark" else ()):
            over, worst = diff(shots[("a", look, name)], shots[("b", look, name)])
            check(over <= SHARE,
                  f"1. {look}, {name}: b draws a's pixels ({over * 100:.3f}% differ by > {LEVEL} levels, worst {worst})")
    raf = [l for l in lb if "raf" in l]
    check(any("look fine" in l and "parts" in l for l in raf), f"3. the hover lines from b reach the panel, naming the parts ({len(raf)})")
    check(raf and all(" 0 bare" in l for l in raf), "   b leaves nothing bare (QA's target: 0 bare)")
    split = [l for l in lb if l.startswith("hover docs b: split start")]
    check(split and all(len(l) <= 250 for l in split), f"4. the split lines (QA, item 1): {len(split)} as the page starts, each 250 characters at most")
    r2 = {c.replace("row ", "").replace(" picked", ""): (f, fl, p) for c, f, fl, p in sb["rows2"]}
    check(bool(r2.get("st", (None,))[0]) and all(f for c, (f, fl, p) in r2.items() if c == "stat"),
          f"5. rows tried whole and kept: the state-layer row and the ⋮ rows the list holds ({r2})")
    check(not r2["move"][0] and not r2["st zb"][0] and r2["st zb"][2] == "b",
          "   split: the row whose ⋮ would move, and the badge row (its ::before filtered on its own)")
    for look in ("paper", "dark"):
        for name in ("move-hovered", "picked"):
            f0, f1 = fb.get((look, name), (None, None))
            check(f0 is not None and f0 == f1, f"   {look}, {name}: b's marks right in the first frame")
    check_snaps(dict(sb["snaps"]))
    check_deep(dict(sb.get("deep", [])))
    check_menu_snap(dict(mn["snaps"]))
    check_idle(idle)
    check_bk(gate, bulk)
    check_boxes(boxes)
    shutil.rmtree(tmp, ignore_errors=True)
    print("FAILED: " + "; ".join(fails) if fails else "all passed")
    sys.exit(1 if fails else 0)


main()

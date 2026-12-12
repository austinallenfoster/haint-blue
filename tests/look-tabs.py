#!/usr/bin/env python3
"""Docs with its tabs panel, just after focus mode goes off (report #1, Austin, 1.81.13, the
11" Air): with the look as one filter over the whole window, Docs' full editor was left half
drawn on the Macs, in Paper and Dark (white where it should be dark, the title bar's parts
piled up, clicks missing what they showed); never in Word, whose pages take the look in parts.
That fault is the Macs' own drawing (Chromium on their graphics chip, under sway): CI's Chromium
draws the old way right too, with or without GPU drawing and a small memory budget (look-dev,
runs 48332998348 and 48338122647). So this checks what CI can: that Docs now takes the look in
parts, and that doing so moved nothing: Austin's test document (public, two tabs), at the
11"'s window size (1366 x 746), opened in focus mode, focus mode turned off from the ghost's
menu as he does; then, against Color (no look) as the control: one page load, the tabs panel
open, the File menu where it opens and taking clicks, Docs' fixed-position parts where they
were, the ghost there, and Dark dark. Needs the internet and Playwright:
    xvfb-run python3 tests/look-tabs.py OUTDIR
"""
import http.server, json, os, shutil, sys, tempfile, threading, time
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "look-tabs"); OUT.mkdir(parents=True, exist_ok=True)
PORT = 8099
DOC = "https://docs.google.com/document/d/1-Dj6nBYTn94UlgpoX1nPRrCkaLAhZtQwAr_mo9puHsk/edit"
W, H = 1366, 746
state = {"look": "color", "focus": True, "tour": "seen"}


class Panel(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        body = json.dumps(state).encode()
        self.send_response(200); self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*"); self.end_headers(); self.wfile.write(body)
    def do_POST(self):
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        if self.path.startswith("/api/look"):          # a ghost's Focus mode: the panel's one setting (AQ)
            try: d = json.loads(body or b"{}")
            except ValueError: d = {}
            if "focus" in d: state["focus"] = bool(d["focus"])
            b = json.dumps(dict(state, ok=True)).encode()
            self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(b)
            return
        self.send_response(200); self.end_headers(); self.wfile.write(b"{}")
    def log_message(self, *a): pass


threading.Thread(target=http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Panel).serve_forever, daemon=True).start()
ext = Path(tempfile.mkdtemp()) / "ext"
shutil.copytree(ROOT / "assets/paper-ext", ext)
if os.environ.get("LOOK_JS"):     # another add-on script to test (look-dev: an older one, as the control)
    shutil.copy(os.environ["LOOK_JS"], ext / "look.js")
for f in list(ext.glob("*.js")) + list(ext.glob("*.json")):
    f.write_text(f.read_text().replace("@@PORT@@", str(PORT)))

fails = []
def check(name, ok, detail=""):
    print(("ok    " if ok else "FAIL  ") + name + (f": {detail}" if detail else ""), flush=True)
    if not ok: fails.append(name)


def near_white(png):
    data = Image.open(png).convert("L").getdata()
    return sum(1 for v in data if v > 235) / len(data)


PROBE = r"""() => {
  const rect = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); };
  const fixed = {};
  for (const d of document.body.querySelectorAll('*')) {
    if (getComputedStyle(d).position !== 'fixed' || d.getBoundingClientRect().width === 0) continue;
    const key = d.id ? '#' + d.id : (typeof d.className === 'string' ? '.' + d.className.trim().split(/\s+/).slice(-1)[0] : d.tagName);
    fixed[key] = rect(d);
  }
  const side = document.querySelector('.left-sidebar-container');
  const ed = document.querySelector('#docs-editor-container');
  return { side: side ? rect(side) : null, fixed,
           htmlFilter: getComputedStyle(document.documentElement).filter,
           partsFilter: ed ? getComputedStyle(ed).filter : null,
           ghost: !!(document.querySelector('button.haint-ghost') || {}).isConnected };
}"""
MENU = r"""() => { const b = document.querySelector('#docs-file-menu').getBoundingClientRect();
  const m = [...document.querySelectorAll('.goog-menu')].find((x) => getComputedStyle(x).display !== 'none' && x.getBoundingClientRect().height > 50);
  if (!m) return null; const r = m.getBoundingClientRect(), hit = document.elementFromPoint(r.left + 30, r.top + 20);
  return { button: [b.left, b.bottom].map(Math.round), menu: [r.left, r.top, r.width, r.height].map(Math.round), hit: !!(hit && m.contains(hit)) }; }"""

# Every 16 px of Docs' title bar, menus and toolbar (#docs-chrome) must be Docs' own there (or a
# menu, a tooltip, our ghost): Austin, 1.81.14, the 11": everything right of the zoom list in
# the toolbar took no clicks (QA: a later part painted over it once each part had its own filter).
GRID = r"""() => {
  const c = document.querySelector('#docs-chrome'); if (!c) return { n: 0, count: 0, misses: ['no #docs-chrome'] };
  const r = c.getBoundingClientRect(), misses = []; let n = 0;
  const name = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  const chain = (e) => { const out = []; while (e && e !== document.body && out.length < 8) { out.push(name(e)); e = e.parentElement; } return out.join(' < '); };
  const part = (e) => { while (e && e.parentElement && e.parentElement !== document.body) e = e.parentElement; return e; };
  const ok = (e) => !!e && (c.contains(e) || !!e.closest('.goog-menu, .jfk-tooltip, [role=tooltip], [role=menu], .haint-ghost, .haint-menu, .haint-tour'));
  for (let y = r.top + 8; y < Math.min(r.bottom, innerHeight) - 1; y += 16)
    for (let x = r.left + 8; x < Math.min(r.right, innerWidth) - 1; x += 16) {
      n++; const e = document.elementFromPoint(x, y);
      if (!ok(e)) { const t = part(e), cs = t && t.nodeType === 1 ? getComputedStyle(t) : null;
        misses.push(Math.round(x) + ',' + Math.round(y) + ': ' + (e ? chain(e) : 'nothing') + '  [part ' + (t ? name(t) : '-') + (cs ? ' ' + cs.position + ' z' + cs.zIndex : '') + ']'); }
    }
  return { n, count: misses.length, misses: misses.slice(0, 30) };
}"""
# Docs' pop-ups as each look shows them: where, and whether a click in one lands in it.
POPUPS = r"""() => [...document.querySelectorAll('.goog-menu, .modal-dialog, [role=dialog], [role=alertdialog], [role=tooltip], .jfk-tooltip, .docs-material-bubble, .appsElementsSnackbarContainer > *')]
  .filter((e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 20 && r.height > 12 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.1; })
  .map((e) => { const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 14));
    return { key: (e.getAttribute('role') || '') + '.' + (typeof e.className === 'string' ? e.className.trim().split(/\s+/)[0] : '') + (e.id ? '#' + e.id : ''),
             rect: [r.left, r.top, r.width, r.height].map(Math.round), hit: !!(h && e.contains(h)) }; })"""
# What 1.81.14 changed for Docs' parts: body's children, whether each was already the
# containing block and stacking context for what it holds, and what inside it is placed against
# the window (absolute with no positioned ancestor in the part, or fixed): QA, 1.81.14.
PARTS = r"""() => [...document.body.children].filter((e) => !/^(SCRIPT|STYLE|LINK|NOSCRIPT|TEMPLATE)$/.test(e.tagName)).map((e) => {
  const cs = getComputedStyle(e), r = e.getBoundingClientRect(); let abs = 0, fixed = 0;
  for (const d of e.querySelectorAll('*')) { const p = getComputedStyle(d).position;
    if (p === 'fixed') fixed++;
    else if (p === 'absolute') { let a = d.parentElement; while (a && a !== e && getComputedStyle(a).position === 'static') a = a.parentElement; if (a === e && cs.position === 'static') abs++; } }
  return (e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/)[0] : '')).padEnd(48)
    + ' ' + [r.left, r.top, r.width, r.height].map(Math.round).join(',') + ' ' + cs.position + ' z' + cs.zIndex + ' ' + cs.display
    + ' placed-against-window: abs ' + abs + ', fixed ' + fixed + (e.hasAttribute('data-haint-parts') ? ' [wrapper: its children filtered]' : '') + (e.hasAttribute('data-haint-lift') ? ' [lifted]' : ''); }).join('\n')"""
ACTIONS = [   # (name, how): what a writer does that opens one of Docs' pop-ups
    ("the File menu", lambda pg: pg.click("#docs-file-menu")),
    ("the Help menu", lambda pg: pg.click("#docs-help-menu")),
    ("the Tools menu", lambda pg: pg.click("#docs-tools-menu")),
    ("Tools > Word count", lambda pg: (pg.click("#docs-tools-menu"), time.sleep(0.8),
                                       pg.click(".goog-menuitem:has-text('Word count')", timeout=4000))),
    ("the page's right-click menu", lambda pg: pg.mouse.click(700, 400, button="right")),
    ("the title's tooltip", lambda pg: pg.hover("#docs-title-widget, .docs-title-input", timeout=4000)),
    ("the cloud icon's bubble", lambda pg: pg.hover("#docs-chrome :is([aria-label*='status' i], [data-tooltip*='status' i], "
                                                     "[aria-label*='saved' i], [data-tooltip*='saved' i], .docs-save-indicator-badge)", timeout=4000)),
]


def popups_after(page, how):
    page.keyboard.press("Escape"); page.mouse.move(700, 600); time.sleep(0.6)
    try:
        how(page)
    except Exception as e:
        return None, str(e).splitlines()[0]
    time.sleep(1.5)
    got = page.evaluate(POPUPS)
    page.keyboard.press("Escape"); time.sleep(0.3); page.keyboard.press("Escape"); page.mouse.move(700, 600); time.sleep(0.5)
    return got, ""


seen, pops = {}, {}
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), headless=False, viewport={"width": W, "height": H},
        args=[f"--disable-extensions-except={ext}", f"--load-extension={ext}", "--no-sandbox"])
    for look in ("color", "paper", "dark"):
        state.update(look=look, focus=True)
        page = ctx.new_page()     # a new tab: Docs' focus mode for this tab starts over
        try:
            page.goto(DOC, wait_until="domcontentloaded", timeout=45000)
            page.wait_for_url("**rm=minimal**", timeout=40000)
            page.wait_for_selector("#docs-editor", timeout=30000)
        except Exception as e:
            check(f"{look}: the test document opens in focus mode", False, str(e).splitlines()[0])
            page.screenshot(path=str(OUT / f"tabs-{look}-failed.png")); page.close(); continue
        time.sleep(6)
        loads, t_off = [], [None]
        page.on("framenavigated", lambda f: loads.append(f.url) if f == page.main_frame and t_off[0] else None)
        page.click("button.haint-ghost"); time.sleep(0.6)
        t_off[0] = time.time()
        page.click(".haint-menu [data-item=focus]")
        time.sleep(10)
        shot = OUT / f"tabs-{look}-1-focus-off.png"
        page.screenshot(path=str(shot))
        info = page.evaluate(PROBE)
        (OUT / f"tabs-{look}.json").write_text(json.dumps(info, indent=1))
        check(f"{look}: focus mode off is one page load", len(loads) == 1, "; ".join(u[-70:] for u in loads))
        check(f"{look}: the tabs panel opens by itself, as on the Mac", bool(info["side"]) and info["side"][2] > 100, str(info["side"]))
        check(f"{look}: the ghost is there", info["ghost"])
        m = None
        if page.query_selector("#docs-file-menu"):
            page.click("#docs-file-menu"); time.sleep(1.2)
            m = page.evaluate(MENU)
            page.screenshot(path=str(OUT / f"tabs-{look}-2-file-menu.png"))
            page.keyboard.press("Escape"); time.sleep(0.5)
        check(f"{look}: the File menu opens under File and takes clicks",
              bool(m) and m["hit"] and abs(m["menu"][0] - m["button"][0]) <= 4 and abs(m["menu"][1] - m["button"][1]) <= 6, str(m))
        seen[look] = (info, m)
        if look == "color":
            (OUT / "tabs-parts.txt").write_text(page.evaluate(PARTS))
            print("      body's parts (Color):\n" + "\n".join("        " + l for l in (OUT / "tabs-parts.txt").read_text().splitlines()), flush=True)
        g = page.evaluate(GRID)
        (OUT / f"tabs-{look}-grid.txt").write_text(json.dumps(g, indent=1))
        check(f"{look}: every point of Docs' title bar and menus takes Docs' own clicks", g["n"] > 50 and g["count"] == 0,
              f'{g["count"]} of {g["n"]} covered' + ("".join("\n        " + x for x in g["misses"][:12]) if g["count"] else ""))
        pops[look] = {}
        for name, how in ACTIONS:
            got, err = popups_after(page, how)
            pops[look][name] = (got, err)
            if look == "color":
                print(f"      {name}: " + (err or json.dumps(got)), flush=True)
                continue
            base, berr = pops["color"].get(name, (None, "not tried"))
            if base is None or not base:
                print(f"note  {look}: {name}: nothing to compare (Color: {berr or 'no pop-up'})", flush=True)
                continue
            mine = {x["key"]: x for x in (got or [])}
            bad = [f'{b["key"]} {b["rect"]} -> ' + (f'{mine[b["key"]]["rect"]} hit {mine[b["key"]]["hit"]}' if b["key"] in mine else "missing")
                   for b in base if b["key"] not in mine or mine[b["key"]]["hit"] != b["hit"]
                   or any(abs(u - v) > 3 for u, v in zip(mine[b["key"]]["rect"], b["rect"]))]
            check(f"{look}: {name}: its pop-ups where they are without the look, taking clicks", not bad, "; ".join(bad))
        if look != "color":
            check(f"{look}: the look is on Docs' parts, not the whole window",
                  info["htmlFilter"] == "none" and (info["partsFilter"] or "none") != "none",
                  f'html {info["htmlFilter"]}, editor {info["partsFilter"]}')
            base = seen.get("color")
            if base:
                moved = {k: (base[0]["fixed"].get(k), v) for k, v in info["fixed"].items() if base[0]["fixed"].get(k) != v}
                check(f"{look}: Docs' fixed-position parts where they are without the look", not moved, json.dumps(moved))
                check(f"{look}: the File menu where it is without the look", bool(m and base[1]) and m["menu"] == base[1]["menu"],
                      f'{m and m["menu"]} vs {base[1] and base[1]["menu"]}')
        if look == "dark":
            white = near_white(shot)
            check("dark: Docs dark all over (no white left where the look doesn't reach)", white < 0.02, f"{white:.1%} near white")
        page.close()
    ctx.close()
print("ALL TABS CHECKS PASSED" if not fails else f"{len(fails)} FAILED: {', '.join(fails)}")
sys.exit(1 if fails else 0)

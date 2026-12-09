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
import http.server, json, shutil, sys, tempfile, threading, time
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
        self.send_response(200); self.end_headers(); self.wfile.write(b"{}")
    def log_message(self, *a): pass


threading.Thread(target=http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Panel).serve_forever, daemon=True).start()
ext = Path(tempfile.mkdtemp()) / "ext"
shutil.copytree(ROOT / "assets/paper-ext", ext)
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

seen = {}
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

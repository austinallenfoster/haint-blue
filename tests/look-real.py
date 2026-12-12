#!/usr/bin/env python3
"""The look add-on on the real Google Docs (a public document, not signed in), in Chromium
with the add-on loaded and a stand-in for the panel service. Takes a picture of each look,
of focus mode, and of the toolbar brought back with the ghost button, and checks what focus
mode hid.  Needs the internet and Playwright:
    pip install playwright && playwright install --with-deps chromium
    xvfb-run python3 tests/look-real.py OUTDIR
"""
import http.server, json, os, shutil, sys, tempfile, threading, time
from PIL import Image
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "look-real"); OUT.mkdir(parents=True, exist_ok=True)
PORT = 8099
DOCS = [   # public documents, viewable without signing in; the first that opens is used
    "https://docs.google.com/document/d/1SO_iWam1VQ33WU082Rj3BRsQj5PzkrC8kZ-uyLvujkM/edit",
    "https://docs.google.com/document/d/1wsGKdiH2lOxsSlqNV_bKXDEmOlSlTHqiUF372sQahnE/edit",
    "https://docs.google.com/document/d/1DoJiBjxGtsBeeVYHzMWyUZ0xJZFJ497uSK1H-xyS1tY/edit",
    "https://docs.google.com/document/d/16YimkR6cN_tbN8iLC7P6AZiRipdjpseotKZK-pbUDZ0/edit",
]
state = {"look": "color", "focus": False, "tour": "new"}   # (tour: shown in no app yet, as the panel says)
WORD_PROBE = r"""() => {
  const w = document.querySelector("#WACViewPanel, #PageContentContainer, #WACViewPanel_EditingElement, [role='document']");
  const r = w ? w.getBoundingClientRect() : null;
  const ids = [...document.querySelectorAll("body *")].filter((e) => {
    const b = e.getBoundingClientRect(); return b.width > 300 && b.height > 16 && b.height < 220 && e.id; })
    .slice(0, 40).map((e) => { const b = e.getBoundingClientRect();
      return "  #" + e.id + " " + Math.round(b.top) + "+" + Math.round(b.height) + (e.classList.contains("haint-focus-away") ? " AWAY" : ""); });
  let c = document.elementFromPoint(innerWidth / 2, innerHeight / 2), chain = [];
  while (c && c !== document.body && chain.length < 12) { const b = c.getBoundingClientRect();
    chain.push(c.tagName.toLowerCase() + (c.id ? "#" + c.id : "") + "[" + Math.round(b.top) + "+" + Math.round(b.height) + "]"); c = c.parentElement; }
  return "middle " + chain.join(" < ") + "\n"
    + "writing " + (w ? (w.id || w.getAttribute("role")) + " top " + Math.round(r.top) + " h " + Math.round(r.height) : "none")
    + " away " + document.querySelectorAll(".haint-focus-away").length + " filter " + !!document.getElementById("haint-paper")
    + " styles " + document.querySelectorAll("style").length + "\n" + ids.join("\n");
}"""

class Panel(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        body = json.dumps(state).encode()
        self.send_response(200); self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*"); self.end_headers(); self.wfile.write(body)
    def do_POST(self):
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        if self.path.startswith("/api/tour"):
            state["tour"] = "seen"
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
for f in list(ext.glob("*.js")) + list(ext.glob("*.json")):
    f.write_text(f.read_text().replace("@@PORT@@", str(PORT)))

fails = []
def middle(png):
    """How bright the middle of a picture is, 0 to 1 (a 240 px square)."""
    im = Image.open(png).convert("L"); w, h = im.size
    box = im.crop((w // 2 - 120, h // 2 - 120, w // 2 + 120, h // 2 + 120))
    return sum(box.getdata()) / (240 * 240 * 255)


def whites(png):
    """The share of a picture that's near white."""
    im = Image.open(png).convert("L")
    data = im.getdata()
    return sum(1 for v in data if v > 235) / len(data)


def colorful(png):
    """The share of a picture in a clear colour other than Haint Blue's (hue 150-230 degrees):
    Dark, like Paper, leaves only grays and Haint Blue (Austin, 1.81.11)."""
    import colorsys
    data = Image.open(png).convert("RGB").getdata()
    n = 0
    for r, g, b in data:
        hi, lo = max(r, g, b), min(r, g, b)
        if hi > 60 and hi - lo > 0.3 * hi:
            hue = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)[0] * 360
            if not 150 <= hue <= 230:
                n += 1
    return n / len(data)


def check(name, ok, detail=""):
    print(("ok    " if ok else "FAIL  ") + name + (f": {detail}" if detail else ""), flush=True)
    if not ok: fails.append(name)

PROBE = """() => {
  const vis = (s) => { const e = document.querySelector(s); if (!e) return "absent";
    const r = e.getBoundingClientRect(); return getComputedStyle(e).display === "none" || r.height === 0 ? "hidden" : "shown " + Math.round(r.height); };
  const ed = document.querySelector("#docs-editor"); const r = ed ? ed.getBoundingClientRect() : null;
  return { minimal: new URLSearchParams(location.search).get("rm") === "minimal", chrome: vis("#docs-chrome"), toolbar: vis("#docs-toolbar-wrapper"), menubar: vis("#docs-menubar"),
           ruler: vis("#kix-horizontal-ruler"), header: vis("#docs-header"), banner: vis("#docs-titlebar-container"),
           editor: r ? [Math.round(r.top), Math.round(r.height), Math.round(r.width)] : null,
           button: !!document.querySelector("button.haint-ghost"),
           label: (document.querySelector("button.haint-ghost .haint-ghost-label") || {}).textContent || null,
           styles: [...document.querySelectorAll("style")].filter((s) => /display: none !important|haint|grayscale/.test(s.textContent)).length,
           editorBg: ed ? getComputedStyle(document.querySelector(".kix-appview-editor") || ed).backgroundColor : null,
           bodyBg: getComputedStyle(document.body).backgroundColor };
}"""

with sync_playwright() as p:
    prof = tempfile.mkdtemp()
    ctx = p.chromium.launch_persistent_context(prof, headless=False, viewport={"width": 1440, "height": 860},
        args=[f"--disable-extensions-except={ext}", f"--load-extension={ext}", "--no-sandbox"])
    page = ctx.new_page()
    logs = []
    page.on("console", lambda m: logs.append(f"[{m.type}] {m.text}"))
    page.on("pageerror", lambda e: logs.append(f"[pageerror] {e}"))
    url = None
    for u in DOCS:
        try:
            page.goto(u, wait_until="domcontentloaded", timeout=45000)
            page.wait_for_selector("#docs-editor", timeout=30000)
            url = u; break
        except Exception as e:
            print(f"note: {u} didn't open: {e}".splitlines()[0])
    check("a public Google Doc opened", url is not None)
    if not url:
        page.screenshot(path=str(OUT / "docs-failed.png")); sys.exit(1)
    time.sleep(4)

    def shot(name, look, focus, wait=5):
        state.update(look=look, focus=focus)
        time.sleep(wait)
        page.screenshot(path=str(OUT / f"docs-{name}.png"))
        info = page.evaluate(PROBE)
        (OUT / f"docs-{name}.json").write_text(json.dumps(info, indent=1))
        print(f"      {name}: {json.dumps(info)}", flush=True)
        return info

    a = shot("1-color", "color", False)
    check("the page as Google draws it has its menus", a["chrome"].startswith("shown"), a["chrome"])
    b = shot("2-paper", "paper", False)
    c = shot("3-paper-focus", "paper", True, wait=12)
    check("focus mode opens Docs' own minimal editor", c["minimal"])
    check("focus mode hides the menus and toolbar", c["chrome"] in ("hidden", "absent") and not c["toolbar"].startswith("shown"),
          f'chrome {c["chrome"]}, toolbar {c["toolbar"]}')
    check("focus mode keeps the writing", bool(c["editor"]) and c["editor"][1] > 300, str(c["editor"]))
    check("the ghost button is there", c["button"])
    # The first-run tour (a new profile: the first time focus mode is on): three cards over the ghost.
    if page.query_selector(".haint-tour"):
        for n in (1, 2, 3):
            page.screenshot(path=str(OUT / f"docs-3a-tour-{n}.png"))
            page.click(".haint-tour-next"); time.sleep(0.5)
        check("the first-run tour shows once, three cards, and goes", not page.query_selector(".haint-tour"))
    else:
        check("the first-run tour shows the first time focus mode is on", False)
    if c["button"]:
        check("the ghost says what its menu holds", c["label"] == "Toolbar, documents & apps", str(c["label"]))
        page.hover("button.haint-ghost"); time.sleep(0.6)
        page.screenshot(path=str(OUT / "docs-3b-ghost-hover.png"))
        op = page.evaluate("() => getComputedStyle(document.querySelector('.haint-ghost-label')).opacity")
        check("hovering the ghost shows its label", float(op) > 0.9, op)
        page.mouse.move(400, 400); time.sleep(0.6)
        op = page.evaluate("() => getComputedStyle(document.querySelector('.haint-ghost-label')).opacity")
        check("and the label goes away after", float(op) < 0.1, op)
        page.click("button.haint-ghost"); time.sleep(0.6)
        page.screenshot(path=str(OUT / "docs-3c-menu.png"))
        items = page.evaluate("() => [...document.querySelectorAll('.haint-menu .haint-menu-item')].map((b) => b.dataset.item)")
        check("the ghost opens its menu: focus mode, all documents", items[:2] == ["focus", "home"], str(items))
        page.click(".haint-menu [data-item=focus]"); time.sleep(12)
        d = page.evaluate(PROBE); page.screenshot(path=str(OUT / "docs-4-toolbar-back.png"))
        print(f"      4-toolbar-back: {json.dumps(d)}")
        check("the menu's Focus mode brings the toolbar back", d["chrome"].startswith("shown"), d["chrome"])
        page.click("button.haint-ghost"); time.sleep(0.6)
        page.screenshot(path=str(OUT / "docs-4b-menu-toolbar.png"))
        page.click(".haint-menu [data-item=focus]"); time.sleep(12)
        e = page.evaluate(PROBE); page.screenshot(path=str(OUT / "docs-5-toolbar-away.png"))
        check("and takes it away again", e["chrome"] in ("hidden", "absent"), e["chrome"])
    shot("6-paper-focus", "paper", True, wait=8)
    g = shot("7-color-regular", "color", False, wait=12)
    check("focus mode off: Docs as usual again", not g["minimal"] and g["chrome"].startswith("shown"), g["chrome"])
    # Dark: the page itself dark (a picture's brightness, in the middle of the page), light in Color.
    shot("8-dark", "dark", False, wait=6)
    dark_mid, color_mid = middle(OUT / "docs-8-dark.png"), middle(OUT / "docs-7-color-regular.png")
    check("Dark on Docs: the page is dark (and light in Color: the check can tell)",
          dark_mid < 0.4 and color_mid > 0.6, f"middle {dark_mid:.2f} in Dark, {color_mid:.2f} in Color")
    tint = colorful(OUT / "docs-8-dark.png")
    check("Dark on Docs: grays and Haint Blue only", tint < 0.005, f"{tint:.2%} of the screen in another colour")
    # Scrolling with the wheel, in focus mode and just after it goes off, in both looks (Austin,
    # 1.81.11: the trackpad sometimes stopped scrolling Docs after focus mode went off).
    SCROLLER = "() => { const s = document.querySelector('.kix-appview-editor'); return s ? s.scrollTop : -1; }"
    def scrolls():
        page.mouse.move(720, 500); time.sleep(0.3)
        before = page.evaluate(SCROLLER)
        page.mouse.wheel(0, 600); time.sleep(1.5)
        after = page.evaluate(SCROLLER)
        page.mouse.wheel(0, -600); time.sleep(0.8)
        return before, after
    # Nothing filtered twice (a filtered element inside a filtered one: Dark twice is light grey,
    # reports #2, #3, #5, #8; QA, 1.81.18).
    DOUBLED = """() => { const on = (e) => getComputedStyle(e).filter !== "none"; let n = 0;
      for (const e of document.body.querySelectorAll("*")) if (on(e)) for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (on(a)) { n++; break; }
      return n; }"""
    for look in ("dark", "paper"):
        shot(f"9-{look}-focus", look, True, wait=12)
        if look == "dark":
            mid = middle(OUT / "docs-9-dark-focus.png")
            check("Dark, focus mode: the page is dark, nothing filtered twice", mid < 0.4 and page.evaluate(DOUBLED) == 0,
                  f"middle {mid:.2f}, doubled {page.evaluate(DOUBLED)}")
        b0, a0 = scrolls()
        check(f"{look.title()}, focus mode: the wheel scrolls the page", a0 > b0, f"scrollTop {b0} -> {a0}")
        shot(f"9-{look}-focus-off", look, False, wait=12)
        b1, a1 = scrolls()
        check(f"{look.title()}, just after focus mode goes off: the wheel scrolls the page", a1 > b1, f"scrollTop {b1} -> {a1}")
    # The document opened fresh in Dark with focus on, several times, as from Docs' home page (Docs'
    # writing area can be empty at the add-on's first pass and fill in after: QA, 1.81.18). Signed
    # out, Docs' home page is the sign-in, so the document is opened straight; the home page itself
    # waits for Austin's Mac.
    for i in range(1, 5):
        state.update(look="dark", focus=True)
        try:
            page.goto(url, wait_until="domcontentloaded", timeout=45000)
            page.wait_for_selector("#docs-editor", timeout=30000)
        except Exception as e:
            print(f"note: reopen {i} didn't open: {e}".splitlines()[0]); continue
        time.sleep(12)
        page.screenshot(path=str(OUT / f"docs-10-dark-reopen-{i}.png"))
        mid, dbl = middle(OUT / f"docs-10-dark-reopen-{i}.png"), page.evaluate(DOUBLED)
        check(f"Dark, focus mode, opened afresh ({i}): the page is dark, nothing filtered twice", mid < 0.4 and dbl == 0,
              f"middle {mid:.2f}, doubled {dbl}")
    # The page's structure, for working out what to hide.
    html = page.evaluate("""() => [...document.querySelectorAll('body > *, #docs-editor-container > *, #docs-chrome > *, .kix-appview-editor-container > *')]
        .map((e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).join('.') : '')
          + ' ' + Math.round(e.getBoundingClientRect().height)).join('\\n')""")
    (OUT / "docs-structure.txt").write_text(html)
    # Word's page (the Office viewer, which shares Word's frame and writing area, since
    # Word itself needs an account): what focus mode puts away there.
    WORDDOC = "https://view.officeapps.live.com/op/view.aspx?src=https%3A%2F%2Fcalibre-ebook.com%2Fdownloads%2Fdemos%2Fdemo.docx"
    try:
        state.update(look="color", focus=False)
        page.goto(WORDDOC, wait_until="domcontentloaded", timeout=45000); time.sleep(15)
        page.screenshot(path=str(OUT / "word-1-color.png"))
        def frames_info():
            out = []
            for f in page.frames:
                try:
                    out.append(f.url[:90] + "\n" + f.evaluate(WORD_PROBE))
                except Exception as e:
                    out.append(f.url[:90] + " (unreadable: " + str(e).splitlines()[0] + ")")
            return "\n".join(out)
        (OUT / "word-structure-1.txt").write_text(frames_info())
        state.update(look="paper", focus=True); time.sleep(6)
        page.screenshot(path=str(OUT / "word-2-paper-focus.png"))
        if page.query_selector("button.haint-ghost"):
            page.hover("button.haint-ghost"); time.sleep(0.6)
            page.screenshot(path=str(OUT / "word-2b-ghost-hover.png"))
            check("Word's ghost says what its menu holds",
                  page.evaluate("() => document.querySelector('.haint-ghost-label').textContent") == "Toolbar, home & apps")
            page.mouse.move(400, 400)
        info = frames_info(); (OUT / "word-structure-2.txt").write_text(info)
        # Dark on Word: the page dark, and no white left where the look's filter can't reach
        # (the elements holding Word's frame: QA, 1.81.6).
        state.update(look="dark", focus=False); time.sleep(6)
        page.screenshot(path=str(OUT / "word-3-dark.png"))
        mid, white = middle(OUT / "word-3-dark.png"), whites(OUT / "word-3-dark.png")
        check("Dark on Word: the page is dark, with no white band", mid < 0.4 and white < 0.03,
              f"middle {mid:.2f}, {white:.1%} of the screen near white")
        tint = colorful(OUT / "word-3-dark.png")
        check("Dark on Word: grays and Haint Blue only", tint < 0.005, f"{tint:.2%} of the screen in another colour")
        state.update(look="paper", focus=True)
        check("the look reaches Word's page", "filter true" in info, "see word-structure-2.txt")
        check("focus mode puts Word's menus and status bar away", "#AppHeaderPanel" not in info and "#WACRibbonPanel" not in info
              and "#WACStatusBarContainer" not in info, "see word-structure-2.txt")
        print(info[:3000])
    except Exception as e:
        print(f"note: Word's page didn't open: {e}".splitlines()[0])
    (OUT / "console.txt").write_text("\n".join(logs))
    ctx.close()

print("ALL REAL-SITE CHECKS PASSED" if not fails else f"{len(fails)} FAILED: {', '.join(fails)}")
sys.exit(1 if fails else 0)

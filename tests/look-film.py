#!/usr/bin/env python3
"""The look's first frames on the real Google Docs, filmed at 60 frames a second (QA, 1.81.20:
opening a document from Docs' home page in Dark, Austin's 11" showed one frame of pure white,
filmed in slow motion). In Dark with focus mode on, two ways into a document's /edit page, as a
click on a link: from another document (in Docs' minimal editor), and from Google's sign-in
page (what Docs' home page is, signed out). Focus mode takes /edit on to Docs' minimal editor,
and each way must end there. The way from another document starts in Docs' minimal editor (the
page focus mode opened); if it isn't there, the reason is printed and the document is opened again
with focus mode on (QA, W, 1.81.22: 2.18's run filmed it from /edit). The CPU is slowed 4x while
filming (the 11" is far slower). The screen itself is filmed (ffmpeg from the X display), so a
frame the browser shows between pages counts too, not only the page's own.
  The stand-in panel answers as Haint Blue's does: a stamp, and an ask with ?wait=<stamp> held
  until the look or focus changes (up to 25 s).
  Fails: a frame of the page with more than 20% of it near white, from a Docs page (the way
  from the sign-in page, another origin, is reported only: see the end).
  The control (an older add-on, given as a folder) is filmed the same way first and only
  reported: whether CI's browser shows the flash at all without the fix.
  Experiments, reported only (QA, V, 1.81.22: where the white from the sign-in page comes from,
  before any browser-level change): from the sign-in page, (1) a real mouse click on a link put in
  the page, not a script's location change (user activation keeps cross-origin paint holding on);
  (2) the sign-in page's html and body in Dark's white as seen (#1f1f1f, unfiltered) first: if
  the white run turns that colour, the browser carries the old page's background colour over;
  (3) the browser in its dark colour mode (--force-dark-mode): if the white run goes dark, it's
  the browser's own background (the theme's new-tab colour) between the two pages' renderers.
  Each film says how many frames were near white, and how many were all one dark colour.
Needs the internet, Playwright, Pillow and ffmpeg (with x11grab), under Xvfb:
    xvfb-run -a -s "-screen 0 1600x1100x24" python3 tests/look-film.py OUTDIR [CONTROL_ADDON]
"""
import http.server, json, os, shutil, subprocess, sys, tempfile, threading, time, urllib.parse
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "look-film"); OUT.mkdir(parents=True, exist_ok=True)
CONTROL = Path(sys.argv[2]) if len(sys.argv) > 2 else None
PORT = 8099
DOCS = [   # public documents (as in look-real.py); two that open are used
    # (The two that opened in 1.81.22's CI first: the others timed out, a minute each, every run.)
    "https://docs.google.com/document/d/1DoJiBjxGtsBeeVYHzMWyUZ0xJZFJ497uSK1H-xyS1tY/edit",
    "https://docs.google.com/document/d/16YimkR6cN_tbN8iLC7P6AZiRipdjpseotKZK-pbUDZ0/edit",
    "https://docs.google.com/document/d/1SO_iWam1VQ33WU082Rj3BRsQj5PzkrC8kZ-uyLvujkM/edit",
    "https://docs.google.com/document/d/1wsGKdiH2lOxsSlqNV_bKXDEmOlSlTHqiUF372sQahnE/edit",
]
HOME = "https://docs.google.com/document/u/0/"     # signed out: Google's sign-in page
state = {"look": "dark", "focus": False, "tour": "seen"}
WHITE, LIMIT, SECONDS, SCALE = 235, 0.20, 7, 4
SLOW = 4   # the CPU slowed this much while filming: the 11" (a 2015 Air) is far slower than CI


def stamp():
    return f"{state['look']}/{state['focus']}"


class Panel(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        if "wait" in q:            # held until the look or focus changes, as the panel does (25 s)
            end = time.monotonic() + 25
            while stamp() == q["wait"][0] and time.monotonic() < end: time.sleep(0.05)
        body = json.dumps(dict(state, stamp=stamp())).encode()
        self.send_response(200); self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*"); self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):   # (a held ask whose browser closed)
            pass
    def do_POST(self):
        self.send_response(200); self.end_headers(); self.wfile.write(b"{}")
    def log_message(self, *a): pass


threading.Thread(target=http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Panel).serve_forever, daemon=True).start()
fails = []


def check(name, ok, detail=""):
    print(("ok    " if ok else "FAIL  ") + name + (f": {detail}" if detail else ""), flush=True)
    if not ok: fails.append(name)


def addon(src):
    ext = Path(tempfile.mkdtemp()) / "ext"
    shutil.copytree(src, ext, ignore=shutil.ignore_patterns("CLAUDE.md"))
    for f in list(ext.glob("*.js")) + list(ext.glob("*.json")):
        f.write_text(f.read_text().replace("@@PORT@@", str(PORT)))
    return ext


def minimal(page):
    """Whether the page is Docs' minimal editor, by its own address: Playwright's page.url said
    /edit there (1.81.23's first run: location /view?rm=minimal&tab=t.0, page.url /edit?tab=t.0),
    which made 1.81.22's run think focus mode hadn't opened it (QA's W)."""
    try:
        return "rm=minimal" in page.evaluate("() => location.search")
    except Exception:
        return "rm=minimal" in page.url


def film(page, name, go):
    """Films the page's part of the screen while `go` clicks through; the share of each frame
    that's near white, a picture of the whitest frame, and the frames over the limit."""
    x, y, w, h = page.evaluate("() => [screenX, screenY + outerHeight - innerHeight, innerWidth, innerHeight]")
    w, h = w - w % (2 * SCALE), h - h % (2 * SCALE)
    raw = OUT / f"{name}.gray"
    cdp = page.context.new_cdp_session(page)
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": SLOW})
    rec = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "x11grab", "-framerate", "60",
                            "-video_size", f"{w}x{h}", "-i", f"{os.environ['DISPLAY']}+{x},{y}", "-t", str(SECONDS),
                            "-vf", f"scale={w // SCALE}:{h // SCALE},format=gray", "-f", "rawvideo", str(raw)])
    time.sleep(1.2)
    try:
        go()
    except Exception as e:   # (the page going away under the call)
        print(f"      ({name}: {str(e).splitlines()[0]})")
    rec.wait(timeout=SECONDS + 30)
    try:
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": 1}); cdp.detach()
    except Exception:
        pass
    fw, fh = w // SCALE, h // SCALE
    data = raw.read_bytes() if raw.exists() else b""
    table = bytes(1 if v > WHITE else 0 for v in range(256))
    darks = bytes(1 if v < 64 else 0 for v in range(256))
    shares, flat, margin = [], 0, []
    mx0, mx1, my0, my1 = fw // 100, max(fw // 25, fw // 100 + 2), fh * 2 // 5, fh * 3 // 5   # the left margin, mid-height
    for i in range(len(data) // (fw * fh)):
        f = data[i * fw * fh:(i + 1) * fw * fh]
        m = [f[y * fw + x] for y in range(my0, my1) for x in range(mx0, mx1)]
        margin.append(sum(m) // len(m))
        shares.append(f.translate(table).count(1) / len(f))
        if f.translate(darks).count(1) / len(f) > 0.98 and max(f) - min(f) < 12: flat += 1   # all one dark colour
    raw.unlink(missing_ok=True)
    if not shares:
        return None
    worst = max(range(len(shares)), key=lambda i: shares[i])
    frame = lambda i: Image.frombytes("L", (fw, fh), data[i * fw * fh:(i + 1) * fw * fh])
    frame(worst).save(OUT / f"{name}-whitest.png")
    # Around the first white run: the frame before, its first, middle and last, and the one after.
    first = next((i for i, v in enumerate(shares) if v > LIMIT), None)
    if first is not None:
        last = first
        while last + 1 < len(shares) and shares[last + 1] > LIMIT: last += 1
        picks = [max(first - 1, 0), first, (first + last) // 2, last, min(last + 1, len(shares) - 1)]
        strip = Image.new("L", (fw * len(picks) + 4 * (len(picks) - 1), fh), 128)
        for k, i in enumerate(picks): strip.paste(frame(i), (k * (fw + 4), 0))
        strip.save(OUT / f"{name}-white-run.png")
    over = [i for i, s in enumerate(shares) if s > LIMIT]
    runs, start = [], None     # frames with any near white, as runs: "first-last (whitest)"
    for i, s in enumerate(shares + [0]):
        if s > 0.02 and start is None: start = i
        if s <= 0.02 and start is not None:
            runs.append(f"{start}-{i - 1} ({max(shares[start:i]):.0%})"); start = None
    line = " ".join(runs)
    (OUT / f"{name}.txt").write_text("\n".join(f"{i / 60:.3f} {s:.4f}" for i, s in enumerate(shares)) + "\n")
    print(f"      {name}: {len(shares)} frames ({w}x{h} at {x},{y}); whitest frame {worst} at {shares[worst]:.0%};"
          f" over {LIMIT:.0%}: {len(over)}; all one dark colour: {flat}; frames with any near white: {line or 'none'}", flush=True)
    # The margin's colour (QA, T, 1.81.22): from its first frame that isn't white on, it never
    # steps away from where it ends (the desk) by more than 8 grey levels.
    end = margin[-1]
    first_dark = next((i for i, v in enumerate(margin) if v <= WHITE), len(margin))
    away = [i for i in range(first_dark, len(margin)) if abs(margin[i] - end) > 8]
    steps = []
    for i, v in enumerate(margin):
        if not steps or abs(v - steps[-1][1]) > 3: steps.append((i, v))
    msteps = " ".join(f"{i}:{v}" for i, v in steps[:16])
    print(f"      {name}: the margin's grey by frame (first frame: value): {msteps}; frames away from the end ({end}): {len(away)}", flush=True)
    return len(over), shares[worst], minimal(page), len(away), msteps


# Why a page isn't in the minimal editor: its address, whether look.js marked it (the look in),
# and focus mode's notes in the tab's session storage (hops nobody asked for; the toolbar wanted).
WHY = """() => { const s = (k) => { try { return sessionStorage.getItem(k); } catch (e) { return "?"; } };
  return location.pathname.replace(/\\/d\\/[^/]+/, "/d/…") + location.search + " mark=" + document.documentElement.getAttribute("data-haint-look")
    + " hops=" + s("haintHops") + " toolbar=" + s("haintToolbar") + " from=" + s("haintFrom"); }"""


def to_sign_in(page, label):
    try:
        page.goto(HOME, wait_until="domcontentloaded", timeout=45000)
    except Exception as e:
        print(f"note: Docs' home page didn't open: {e}".splitlines()[0])
    time.sleep(6)
    page.screenshot(path=str(OUT / f"{label}-home.png"))


def run(label, src, experiments=False, args=()):
    """Both ways into a document, with this add-on: (frames over the limit, whitest, whether the
    page ended in Docs' minimal editor, as focus mode does) for each."""
    results = {}
    with sync_playwright() as p:
        prof = tempfile.mkdtemp()
        ext = addon(src)
        ctx = p.chromium.launch_persistent_context(prof, headless=False, no_viewport=True,
            args=[f"--disable-extensions-except={ext}", f"--load-extension={ext}", "--no-sandbox",
                  "--window-position=0,0", "--window-size=1280,900", *args])
        page = ctx.new_page()          # (as look-real.py: not the tab the browser opened at its start)
        opened = []
        for u in DOCS:
            try:
                page.goto(u, wait_until="domcontentloaded", timeout=45000)
                page.wait_for_selector("#docs-editor", timeout=30000)
                opened.append(u)
            except Exception as e:
                print(f"note: {u} didn't open: {e}".splitlines()[0])
            if len(opened) == 2: break
        if len(opened) < 2:
            check(f"{label}: two public Google Docs opened", False); ctx.close(); return results
        # Focus mode on once the document is in (as look-real.py does): a hop someone asked for,
        # so focus mode's loop guard (three hops nobody asked for in 30 s) starts over.
        time.sleep(4)
        state["focus"] = True
        time.sleep(12)     # the minimal editor; the add-on's pre-paint files registered for Dark + focus
        here = page.evaluate("() => location.pathname.replace(/\\/d\\/[^/]+/, '/d/…') + location.search")
        print(f"      {label}: focus on: {here}", flush=True)
        if not minimal(page):          # (the way from a document starts in the minimal editor)
            print(f"note  {label}: the page already open isn't Docs' minimal editor: {page.evaluate(WHY)}", flush=True)
            try:                       # opened again with focus mode on: it hops there as it loads
                page.goto(opened[0], wait_until="domcontentloaded", timeout=45000)
                page.wait_for_url("**rm=minimal**", timeout=30000)
                page.wait_for_selector("#docs-editor", timeout=30000)
                time.sleep(4)
            except Exception as e:
                print(f"note: {str(e).splitlines()[0]}")
            print(f"      {label}: opened again: {page.evaluate(WHY)}", flush=True)
        results["start-minimal"] = minimal(page)
        click = "(u) => setTimeout(() => { location.href = u; }, 0)"
        # From one document to another (Docs' minimal editor -> the other's /edit -> its minimal editor).
        results["document"] = film(page, f"{label}-from-document", lambda: page.evaluate(click, opened[1]))
        # From the sign-in page (Docs' home page, signed out) to a document's /edit.
        to_sign_in(page, label)
        results["sign-in"] = film(page, f"{label}-from-sign-in", lambda: page.evaluate(click, opened[0]))
        time.sleep(1)
        page.screenshot(path=str(OUT / f"{label}-after.png"))
        if experiments:
            # (1) A real click: a link put in the sign-in page, clicked with the mouse.
            to_sign_in(page, label + "-click")
            link = """(u) => { const a = document.createElement("a"); a.href = u; a.id = "haint-film-link"; a.textContent = "open";
              a.style.cssText = "position:fixed;left:40px;top:40px;width:200px;height:80px;z-index:2147483647;display:block;background:#888";
              document.documentElement.appendChild(a); }"""
            page.evaluate(link, opened[1])
            results["click"] = film(page, f"{label}-sign-in-click", lambda: page.mouse.click(140, 80))
            # (2) The sign-in page's html and body in Dark's white as seen, unfiltered, first.
            to_sign_in(page, label + "-colour")
            page.evaluate("""() => { for (const e of [document.documentElement, document.body]) e && e.style.setProperty("background-color", "#1f1f1f", "important"); }""")
            time.sleep(0.5)
            page.screenshot(path=str(OUT / f"{label}-colour-home.png"))
            results["colour"] = film(page, f"{label}-sign-in-colour", lambda: page.evaluate(click, opened[0]))
        ctx.close()
    state["focus"] = False
    return results


if CONTROL:
    before = run("before", CONTROL)
    for way, r in before.items():
        if not isinstance(r, tuple) and r is not None: continue   # (start-minimal: a flag)
        seen = r is not None and r[0] > 0
        print(f"note  control, from the {way}: " + ("no film" if r is None else
              f"{r[0]} frames over {LIMIT:.0%} near white (whitest {r[1]:.0%}; ended in the minimal editor: {r[2]}): "
              + ("CI's browser shows the flash without the fix" if seen else "CI's browser doesn't show it: the 11\" is the check")), flush=True)
now = run("now", ROOT / "assets/paper-ext", experiments=True)
check("the way from a document starts in Docs' minimal editor", now.get("start-minimal") is True)
# QA's path: a Docs page to a document's /edit (same origin, as Docs' home page to a document
# signed in). 1.81.21's CI: 2.16 showed 19 white frames there, 2.17 none.
r = now.get("document")
check("Dark, focus on, from a Docs page into a document's /edit: it ends in the minimal editor, no frame of the page near white",
      r is not None and r[2] and r[0] == 0,
      "no film" if r is None else f"{r[0]} frames over {LIMIT:.0%} (whitest {r[1]:.0%}); minimal editor: {r[2]}")
check("Dark, focus on, from a Docs page into a document: the margin never steps away from the desk once it's in",
      r is not None and r[3] == 0, "no film" if r is None else f"{r[3]} frames away; {r[4]}")
# From Google's sign-in page (another origin): reported, not failed, until the white there is
# understood. In 1.81.21's CI it stayed (19 frames) with the pre-paint files: very likely the
# browser's own background between two pages' renderers (QA: find where Chromium paints it in
# its source before any browser-level change).
r = now.get("sign-in")
print("note  from the sign-in page (another origin) into a document: " + ("no film" if r is None else
      f"{r[0]} frames over {LIMIT:.0%} near white (whitest {r[1]:.0%}); minimal editor: {r[2]}"), flush=True)
# QA's V experiments (reported only): where the white from the sign-in page comes from.
dark_mode = run("dark-mode", ROOT / "assets/paper-ext", args=("--force-dark-mode",))
for name, r in [("(1) a real mouse click on a link", now.get("click")),
                ("(2) the sign-in page's html and body #1f1f1f first", now.get("colour")),
                ("(3) the browser in its dark colour mode", dark_mode.get("sign-in"))]:
    print(f"note  V {name}, sign-in page into a document: " + ("no film" if r is None else
          f"{r[0]} frames over {LIMIT:.0%} near white (whitest {r[1]:.0%}); minimal editor: {r[2]}"), flush=True)
print("ALL FILM CHECKS PASSED" if not fails else f"{len(fails)} FAILED: {', '.join(fails)}")
sys.exit(1 if fails else 0)

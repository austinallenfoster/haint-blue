#!/usr/bin/env python3
"""Opening a Docs document from Docs' home page with focus mode on, in Dark, filmed (QA, AD on
1.81.28). The 11" showed ~380 ms of featureless white: /edit committed and never drew, focus mode's
hop replaced it, and the minimal editor's new view had nothing of the page before it to show, only
the background colour carried over from Docs' home page (its root background before the look's
filter: white). Since add-on 2.25 a session rule (bg.js) sends /edit to the minimal editor before
anything commits, so paint holding keeps the home page on screen until the minimal editor draws.

No Google here: Docs is played by a local HTTPS server (the browser maps docs.google.com to it and
ignores its made-up certificate), so the pages are the same every run and CI can reach "Docs' home
page" signed in or not. The document pages send their head at once and their body after DELAY ms,
so /edit (in the control) is gone before it can draw and the minimal editor draws late, as on the 11".
  Checks (the add-on in this tree; each fails on 2.24):
  1. a click on a document link on the home page never asks the server for /edit, and lands on the
     same /view?...&rm=minimal address docsGo hops to (query and #heading kept);
  2. filmed (the screen, 60 fps, ffmpeg x11grab): no frame with more than 20% of the page near white
     from the click until the document shows;
  3. the ghost's "Focus mode" off: the panel's one setting is off (POST /api/look), the tab goes to
     /edit and stays (the rule is out); on again: the setting on, back in the minimal editor;
  4. focus mode off from the panel, in the minimal editor: /edit, and it stays.
  5. a new document (QA, AP on 1.81.29): the home page's "Blank" link opens /document/u/0/create,
     whose page draws, then calls replaceState to /document/d/NEW/edit?tab=t.0 (as Docs does; no
     request). Focus off: it stays at /edit (no reload) with the look in parts, never one filter on
     html. Focus on: the create page is a document page (parts, focus mode) and lands in the minimal
     editor with no near-white frame; back goes to the home page, forward and a reload stay in the
     minimal editor. (Fails on 2.25: one filter on html, no hop.)
  7. a new document typed in before Docs swaps its address (QA, AS on 1.81.30), focus on: it stays at
     /edit (no reload, the words kept) in focus mode's style, with one "create" line (stayed (key));
     the panel off then on: the bars, then the minimal editor. Case 5's new document says "hop".
     (Fails on 2.26: the hop reloads it.)
  6. one focus mode everywhere (Austin, QA's AQ): the ghost on Docs' home page turns the panel's
     setting off, and a document opened then has its menus (/edit); the ghost in that document turns
     it on: the minimal editor, and the home page's ghost says on; the panel off: the document to
     /edit, the home page's ghost off; the panel on: no page left in /edit. (Fails on 2.25: per tab.)
  The control (an older add-on, given as a folder) is filmed the same way first and only reported:
  whether this browser shows the white at all without the fix.
Needs Playwright, Pillow, ffmpeg (x11grab) and openssl, under Xvfb:
    xvfb-run -a -s "-screen 0 1280x900x24" python3 tests/docs-open-test.py OUTDIR [CONTROL_ADDON]
"""
import http.server, json, os, shutil, ssl, subprocess, sys, tempfile, threading, time, urllib.parse
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "docs-open"); OUT.mkdir(parents=True, exist_ok=True)
CONTROL = Path(sys.argv[2]) if len(sys.argv) > 2 else None
PANEL_PORT, DELAY, WHITE, LIMIT, W, H = 8099, 900, 235, 0.20, 1100, 800
HOME = "https://docs.google.com/document/u/0/"
DOC = "/document/d/1HaintBlueTestDocument0000000000000/"
NEW = "/document/d/1HaintBlueNewDocument00000000000000/"
CREATE = "/document/u/0/create?usp=docs_home&ths=true"
state = {"look": "dark", "focus": True, "tour": "seen"}
requests, worker_lines, posted = [], [], []
fails = []


def check(ok, what):
    print(("ok    " if ok else "FAIL  ") + what, flush=True)
    if not ok: fails.append(what)


def stamp():
    return f"{state['look']}/{state['focus']}"


class Panel(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        if "wait" in q:
            end = time.monotonic() + 25
            while stamp() == q["wait"][0] and time.monotonic() < end: time.sleep(0.05)
        self.answer({**state, "stamp": stamp(), "addon": "0"})

    def do_POST(self):
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        try:
            d = json.loads(body or b"{}")
            if d.get("event") == "worker": worker_lines.append(d.get("line"))
        except ValueError: d = {}
        if urllib.parse.urlparse(self.path).path == "/api/look":   # a ghost's Focus mode: the one setting (AQ)
            if "focus" in d: state["focus"] = bool(d["focus"]); posted.append(d)
            return self.answer({**state, "stamp": stamp(), "addon": "0", "ok": True})
        self.answer({"ok": True})

    def answer(self, d):
        b = json.dumps(d).encode()
        self.send_response(200); self.send_header("Content-Type", "application/json")
        try:
            self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
        except OSError: pass   # (a held ask whose browser went away)

    def log_message(self, *a): pass


# html and body white, as Docs' own (the look's one filter on html shows them dark; Blink reports
# the root's colour before the filter: white).
HOME_PAGE = f"""<!doctype html><html style="background:#fff"><head><title>Docs</title></head><body style="margin:0;font:16px sans-serif;background:#fff">
<div style="padding:24px 48px"><h1>Recent documents</h1>
<p><a id="doc" href="{DOC}edit?usp=drive_web#heading=h.test" style="display:inline-block;padding:20px;border:1px solid #ccc">A test document</a>
<a id="new" href="{CREATE}" style="display:inline-block;padding:20px;border:1px solid #ccc">Blank</a></p>
<p>{"Words on Docs' home page. " * 40}</p></div></body></html>"""


def doc_page(path):
    return f"""</head><body style="margin:0"><div id="docs-chrome" style="height:{0 if 'rm=minimal' in path else 110}px;overflow:hidden">menus</div>
<div id="docs-editor-container"><div id="docs-editor" style="height:700px"><div class="kix-appview-editor" style="height:700px">
<div style="width:600px;margin:40px auto;background:#fff;min-height:600px;padding:40px">{"The document's words. " * 60}</div></div></div></div>
</body></html>"""


# Docs' new document: the editor at /create, drawn at once; then Docs swaps in the new document's
# address by history (QA's journal on the 11": a link to /create?usp&ths, then same page, history ->
# /document/d/*/edit?tab). What the add-on had on this page just before is kept for the test.
# (The swap at 1.2 s, after the page has drawn: QA's reading; not verified on real Docs.)
# Typing goes to Docs' text event target, a same-origin frame of its own that Docs focuses as the
# editor starts (keys there never reach the top page's listeners): played by an editable frame here.
CREATE_PAGE = f"""<!doctype html><html><head><title>Untitled document</title></head><body style="margin:0">
<div id="docs-chrome" style="height:110px;overflow:hidden">menus</div>
<div id="docs-editor-container"><div id="docs-editor" style="height:700px"><div class="kix-appview-editor" style="height:700px"></div></div></div>
<iframe class="docs-texteventtarget-iframe" tabindex="-1" style="position:absolute;top:-10000px;width:1px;height:1px;border:0"></iframe>
<script>
setTimeout(() => {{ const d = document.querySelector(".docs-texteventtarget-iframe").contentDocument;
  d.body.contentEditable = "true"; d.body.focus(); }}, 200);
// Docs builds its editor's page by script, well after the add-on's look is in (the 11"'s probe: the
// mark before Docs' content): the white sheet comes 400 ms in, not in the first frame.
setTimeout(() => {{ const p = document.createElement("div"); p.style.cssText = "width:600px;margin:40px auto;background:#fff;min-height:600px;padding:40px";
  document.querySelector(".kix-appview-editor").appendChild(p); }}, 400);
setTimeout(() => {{
  const f = (e) => getComputedStyle(e).filter.startsWith("url") ? "look" : "none";
  sessionStorage.setItem("createSaw", "html=" + f(document.documentElement) + " editor=" + f(document.getElementById("docs-editor-container"))
    + " chrome=" + getComputedStyle(document.getElementById("docs-chrome")).display);
  history.replaceState(null, "", "{NEW}edit?tab=t.0");
}}, 1200);</script></body></html>"""


class Docs(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def do_GET(self):
        requests.append(self.path)
        p = urllib.parse.urlparse(self.path).path
        if p.startswith("/document/u/0/create"):
            return self.whole(CREATE_PAGE)
        if p.startswith("/document/u/0"):
            return self.whole(HOME_PAGE)
        if p.startswith(DOC) or p.startswith(NEW):
            # The head at once, the body DELAY ms later: nothing to draw before then.
            self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Transfer-Encoding", "chunked"); self.end_headers()
            # (No body yet: Docs' long head. Nothing contentful, so Blink holds the page's first frame back.)
            self.chunk("<!doctype html><html><head><title>A test document</title>")
            time.sleep(DELAY / 1000)
            self.chunk(doc_page(self.path)); self.chunk("")
            return
        self.send_response(404); self.send_header("Content-Length", "0"); self.end_headers()

    def chunk(self, s):
        b = s.encode()
        try:
            self.wfile.write(b"%x\r\n%s\r\n" % (len(b), b)); self.wfile.flush()
        except OSError: pass   # (the page left meanwhile)

    def whole(self, s):
        b = s.encode()
        self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)

    def log_message(self, *a): pass


def serve(handler, port, tls=None):
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
    srv.daemon_threads = True
    if tls: srv.socket = tls.wrap_socket(srv.socket, server_side=True)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def addon(src, dest):
    shutil.copytree(src, dest)
    for f in dest.rglob("*"):
        if f.suffix in (".js", ".json"): f.write_text(f.read_text().replace("@@PORT@@", str(PANEL_PORT)))
    (dest / "CLAUDE.md").unlink(missing_ok=True)
    return dest


def white_frames(video, box):
    """Frames with more than LIMIT of the page's box near white."""
    x, y, w, h = box
    frames = Path(tempfile.mkdtemp()) / "f"
    frames.mkdir()
    subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(video), "-vf", f"crop={w}:{h}:{x}:{y},scale={w // 4}:{h // 4}",
                    str(frames / "%04d.png")], check=True)
    out = []
    for f in sorted(frames.glob("*.png")):
        g = Image.open(f).convert("L")
        hist = g.histogram()
        out.append(sum(hist[WHITE:]) / (g.width * g.height))
    shutil.rmtree(frames.parent, ignore_errors=True)
    return out


def film(page, name, act, wait):
    """The screen at 60 fps around act() until wait() returns: frames with near white, as a list."""
    box = page.evaluate("[screenX, screenY + outerHeight - innerHeight, innerWidth, innerHeight]")
    box = [max(0, box[0]), max(0, box[1]), box[2] - box[2] % 4, box[3] - box[3] % 4]
    video = OUT / f"{name}.mp4"
    rec = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "x11grab", "-framerate", "60",
                            "-video_size", f"{W}x{H}", "-i", os.environ.get("DISPLAY", ":99") + "+0,0",
                            "-c:v", "libx264", "-preset", "ultrafast", "-qp", "0", str(video)], stdin=subprocess.PIPE)
    time.sleep(1.0)
    act()
    try: wait()
    except Exception as e: print("  (didn't arrive:", str(e).splitlines()[0], ")")
    page.wait_for_timeout(1200)
    rec.communicate(b"q", timeout=30)
    return [i for i, s in enumerate(white_frames(video, box)) if s > LIMIT]


def new_document(page, box, name):
    """5. A new document from the home page (QA, AP)."""
    path = lambda: urllib.parse.urlparse(page.url).path
    # Focus off: Docs' own address swap and nothing more; the look in parts all along.
    state["focus"] = False
    page.goto(HOME); page.wait_for_timeout(2500)
    requests.clear(); n = len(worker_lines)
    page.click("#new")
    try: page.wait_for_url(f"**{NEW}edit**", timeout=10000)
    except Exception: pass
    page.wait_for_timeout(3000)
    saw = page.evaluate("sessionStorage.getItem('createSaw')")
    now = page.evaluate("""() => { const f = (e) => getComputedStyle(e).filter.startsWith("url") ? "look" : "none";
      return "html=" + f(document.documentElement) + " editor=" + f(document.getElementById("docs-editor-container")); }""")
    check(saw == "html=none editor=look chrome=block", f"5. a new document, focus off: /create in parts, never one filter on html ({saw})")
    check(path() == NEW + "edit" and now == "html=none editor=look" and not any(r.startswith(NEW) for r in requests),
          f"   and after Docs' address swap: /edit, still in parts, no reload ({page.url}, {now}, requests {requests})")
    off = [l for l in worker_lines[n:] if l and l.startswith("create tab ")]
    check(len(off) == 1 and off[0].endswith(" ms after start, focus off: stayed"), f"   one line: the swap, focus off (AS) ({off})")
    # Focus on: the create page as a document in focus mode, then the minimal editor, filmed.
    state["focus"] = True
    page.goto(HOME); page.wait_for_timeout(2500)
    requests.clear(); n = len(worker_lines)
    white = film(page, f"{name}-new", lambda: page.click("#new"), lambda: page.wait_for_url("**rm=minimal**", timeout=15000)
                 or page.wait_for_selector(".kix-appview-editor", timeout=15000))
    saw = page.evaluate("sessionStorage.getItem('createSaw')")
    check(saw == "html=none editor=look chrome=none", f"   focus on: /create is a document page in focus mode (parts, no title bar) ({saw})")
    check(page.url == f"https://docs.google.com{NEW}view?tab=t.0&rm=minimal", f"   and lands in the minimal editor, its tab kept ({page.url})")
    check(not white, f"   with no near-white frame ({len(white)})")
    hop = [l for l in worker_lines[n:] if l and l.startswith("create tab ")]
    check(len(hop) == 1 and hop[0].endswith(" ms after start, hop"), f"   one line: when Docs swapped the address, and the hop (AS) ({hop})")
    page.go_back(); page.wait_for_timeout(2000)
    back = page.url
    page.go_forward(); page.wait_for_timeout(2500)
    fwd = page.url
    page.reload(); page.wait_for_timeout(3000)
    check(back == HOME and "rm=minimal" in fwd and page.url == fwd,
          f"   back: the home page ({back}); forward ({fwd}) and a reload ({page.url}): the minimal editor")


def typed_first(page):
    """7. A new document the writer has already typed in when Docs swaps its address (QA, AS on
    1.81.30: on the 11" the hop came ~0.5 s after the page showed, reloading under the writer)."""
    path = lambda: urllib.parse.urlparse(page.url).path
    state["focus"] = True
    page.goto(HOME); page.wait_for_timeout(2500)
    requests.clear(); n = len(worker_lines)
    page.click("#new")
    page.wait_for_timeout(700)
    page.keyboard.type("Once")                          # (into Docs' text frame, before the swap at 1.2 s)
    page.wait_for_timeout(3500)
    typed = page.evaluate("(document.querySelector('.docs-texteventtarget-iframe') || {}).contentDocument?.body.textContent ?? 'gone'")
    chrome = page.evaluate("getComputedStyle(document.getElementById('docs-chrome')).display")
    line = [l for l in worker_lines[n:] if l and l.startswith("create tab ")]
    check(path() == NEW + "edit" and not any(r.startswith(NEW) for r in requests) and typed == "Once",
          f"7. typed before Docs' swap, focus on: it stays at /edit, no reload, the words kept ({page.url}, {requests}, {typed!r})")
    check(chrome == "none", f"   in focus mode's style there (the bars put away) ({chrome})")
    check(len(line) == 1 and line[0].endswith(" ms after start, stayed (key)"), f"   one line: the swap and stayed (key) ({line})")
    # The setting changed afterwards is someone asking: off shows the bars, on goes to the minimal editor.
    state["focus"] = False
    page.wait_for_timeout(2500)
    chrome = page.evaluate("getComputedStyle(document.getElementById('docs-chrome')).display")
    check(path() == NEW + "edit" and chrome == "block", f"   then the panel off: /edit with its bars ({page.url}, {chrome})")
    state["focus"] = True
    try: page.wait_for_url("**rm=minimal**", timeout=10000)
    except Exception: pass
    page.wait_for_timeout(1000)
    check("rm=minimal" in page.url, f"   and on again: the minimal editor ({page.url})")


def one_setting(ctx, page):
    """6. One focus mode everywhere (QA, AQ)."""
    ghost = lambda p: p.evaluate("(document.querySelector('button.haint-ghost') || {dataset: {}}).dataset.state || 'none'")
    def flip(p):
        p.click("button.haint-ghost"); p.wait_for_timeout(300)
        p.click(".haint-menu [data-item=focus]")
    state["focus"] = True
    page.goto(HOME); page.wait_for_timeout(2500)
    flip(page); page.wait_for_timeout(1500)
    check(state["focus"] is False and ghost(page) == "off", f"6. the ghost on Docs' home page turns the panel's setting off ({state['focus']}, ghost {ghost(page)})")
    doc = ctx.new_page()
    doc.goto(f"https://docs.google.com{DOC}edit?usp=drive_web"); doc.wait_for_timeout(3500)
    check(urllib.parse.urlparse(doc.url).path.endswith("/edit") and ghost(doc) == "off", f"   a document opened then has its menus: /edit, its ghost off ({doc.url}, {ghost(doc)})")
    flip(doc)
    try: doc.wait_for_url("**rm=minimal**", timeout=10000)
    except Exception: pass
    doc.wait_for_timeout(1500)
    check(state["focus"] is True and "rm=minimal" in doc.url and ghost(page) == "focus",
          f"   its ghost on: the setting on, the minimal editor, the home page's ghost on ({state['focus']}, {doc.url}, {ghost(page)})")
    state["focus"] = False
    try: doc.wait_for_url("**/edit**", timeout=10000)
    except Exception: pass
    doc.wait_for_timeout(2000)
    check(urllib.parse.urlparse(doc.url).path.endswith("/edit") and ghost(page) == "off" and ghost(doc) == "off",
          f"   the panel off: the document to /edit, every ghost off ({doc.url}, {ghost(page)}, {ghost(doc)})")
    state["focus"] = True
    try: doc.wait_for_url("**rm=minimal**", timeout=10000)
    except Exception: pass
    doc.wait_for_timeout(2000)
    check("rm=minimal" in doc.url and ghost(page) == "focus" and ghost(doc) == "focus",
          f"   the panel on: no page left in /edit, every ghost on ({doc.url}, {ghost(page)}, {ghost(doc)})")
    doc.close()


def run(name, ext_src, tmp, port, full):
    print(f"--- {name}", flush=True)
    state.update(look="dark", focus=True)
    requests.clear()
    ext = addon(ext_src, tmp / f"ext-{name}")
    prof = tmp / f"prof-{name}"
    with sync_playwright() as p:
        ctx = p.chromium.launch_persistent_context(str(prof), headless=False, no_viewport=True, ignore_https_errors=True,
            args=[f"--disable-extensions-except={ext}", f"--load-extension={ext}", "--no-sandbox", "--no-first-run",
                  f"--host-resolver-rules=MAP docs.google.com 127.0.0.1:{port}", "--ignore-certificate-errors", "--no-proxy-server",
                  "--window-position=0,0", f"--window-size={W},{H}"])
        page = ctx.pages[0] if ctx.pages else ctx.new_page()
        page.goto(HOME)
        page.wait_for_timeout(2500)                     # the look in, the worker's rule in
        page.bring_to_front()
        box = page.evaluate("[screenX, screenY + outerHeight - innerHeight, innerWidth, innerHeight]")
        box = [max(0, box[0]), max(0, box[1]), box[2] - box[2] % 4, box[3] - box[3] % 4]
        requests.clear()
        video = OUT / f"{name}.mp4"
        rec = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "x11grab", "-framerate", "60",
                                "-video_size", f"{W}x{H}", "-i", os.environ.get("DISPLAY", ":99") + "+0,0",
                                "-c:v", "libx264", "-preset", "ultrafast", "-qp", "0", str(video)], stdin=subprocess.PIPE)
        time.sleep(1.0)
        page.click("#doc")                              # a real click (user activation, as the writer's)
        try:
            page.wait_for_url("**rm=minimal**", timeout=15000)
            page.wait_for_selector(".kix-appview-editor", timeout=15000)
        except Exception as e:
            print("  (the document never showed:", str(e).splitlines()[0], ")")
        page.wait_for_timeout(1200)
        rec.communicate(b"q", timeout=30)
        shares = white_frames(video, box)
        if shares and shares[0] > LIMIT: print("  (the home page itself shows white: no look on it? this film can't tell)")
        white = [i for i, s in enumerate(shares) if s > LIMIT]
        edit_asked = any(r.startswith(DOC + "edit") for r in requests)
        print(f"  {len(shares)} frames; near-white (> {LIMIT:.0%} of the page): {len(white)}"
              + (f", frames {white[0]}-{white[-1]} (~{len(white) * 1000 // 60} ms)" if white else "")
              + f"; the server was asked for /edit: {edit_asked}; landed at {urllib.parse.urlparse(page.url).path.split('/')[-1]}?{urllib.parse.urlparse(page.url).query}#{urllib.parse.urlparse(page.url).fragment}", flush=True)
        # Ten frames a second from just before the click, for a look at what showed.
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", "0.9", "-t", "1.4", "-i", str(video), "-vf",
                        "fps=10,scale=275:200,tile=7x2", "-frames:v", "1", str(OUT / f"{name}-strip.png")])
        page.screenshot(path=str(OUT / f"{name}-doc.png"))
        result = {"white": len(white), "edit": edit_asked, "url": page.url}
        if full:
            check(not edit_asked, "1. a click on the home page never asks for /edit (redirected before it commits)")
            check(page.url == f"https://docs.google.com{DOC}view?usp=drive_web&rm=minimal#heading=h.test",
                  f"   and lands where docsGo goes, query and #heading kept ({page.url})")
            check(not white, f"2. no near-white frame from the click until the document shows ({len(white)})")
            # 3. The ghost: focus mode off (the panel's one setting), then on again.
            page.click("button.haint-ghost"); page.wait_for_timeout(300)
            page.click(".haint-menu [data-item=focus]")
            try: page.wait_for_url("**/edit**", timeout=10000)
            except Exception: pass
            page.wait_for_timeout(3000)
            check(urllib.parse.urlparse(page.url).path.endswith("/edit") and state["focus"] is False,
                  f"3. the ghost's focus mode off: the panel's setting off ({state['focus']}), /edit, and it stays ({page.url})")
            page.wait_for_selector("button.haint-ghost", timeout=10000)
            page.click("button.haint-ghost"); page.wait_for_timeout(300)
            page.click(".haint-menu [data-item=focus]")
            try: page.wait_for_url("**rm=minimal**", timeout=10000)
            except Exception: pass
            page.wait_for_timeout(1500)
            check("rm=minimal" in page.url and state["focus"] is True, f"   on again: the setting on ({state['focus']}), the minimal editor ({page.url})")
            # 4. Focus mode off from the panel.
            state["focus"] = False
            try: page.wait_for_url("**/edit**", timeout=10000)
            except Exception: pass
            page.wait_for_timeout(3000)
            check(urllib.parse.urlparse(page.url).path.endswith("/edit"), f"4. focus off from the panel: /edit, and it stays ({page.url})")
            new_document(page, box, name)
            typed_first(page)
            one_setting(ctx, page)
            print("  worker lines:", *[l for l in worker_lines if l and l.startswith(("docs redirect", "nav ", "probe"))][:16], sep="\n    ")
        ctx.close()
    return result


def main():
    tmp = Path(tempfile.mkdtemp())
    subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=docs.google.com",
                    "-addext", "subjectAltName=DNS:docs.google.com", "-keyout", str(tmp / "k.pem"), "-out", str(tmp / "c.pem")],
                   check=True, capture_output=True)
    tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); tls.load_cert_chain(tmp / "c.pem", tmp / "k.pem")
    docs = serve(Docs, 0, tls)
    serve(Panel, PANEL_PORT)
    port = docs.server_address[1]
    if CONTROL:
        c = run("control", CONTROL, tmp, port, False)
        print(f"  control: {'the white shows without the fix' if c['white'] else 'no white here even without the fix (this browser/screen does not show it)'}", flush=True)
    run("now", ROOT / "assets/paper-ext", tmp, port, True)
    shutil.rmtree(tmp, ignore_errors=True)
    print("FAILED: " + "; ".join(fails) if fails else "all passed")
    sys.exit(1 if fails else 0)


main()

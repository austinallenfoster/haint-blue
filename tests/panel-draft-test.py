"""Report a problem's draft across the panel closing (QA, BN on 1.81.33: a report lost words in its
middle: the writer clicked away while a draft was still on its way, and the window quit at once).
The panel's page (panel.html) in Chromium against a stand-in panel whose draft saves are slow (a
send in flight), closed the way carrel-panel-window closes it (haintClose, then its close message):
  1. words typed during a send are saved before the close message, in order; reopened, the
     report holds every character;
  2. a panel opened and closed without typing never writes the draft (one saved stays);
  3. Send while a draft is on its way: the draft doesn't come back after the report.
Fails before BN (the page sent its close message at once, with the newest words unsaved).
(CI: look-real.yml, with Playwright; locally: python3 tests/panel-draft-test.py.)"""
import http.server, json, os, sys, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
HTML = (ROOT / "package/usr/lib/carrel/panel.html").read_bytes()
st = {"draft": "", "slow": 0.0, "log": []}
fails = []


def check(ok, what):
    print(("ok    " if ok else "FAIL  ") + what, flush=True)
    if not ok: fails.append(what)


class Panel(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path.split("?")[0] in ("/", "/index.html"):
            return self.reply(HTML, "text/html; charset=utf-8")
        self.json({"waiting": 0, "draft": st["draft"]} if self.path.startswith("/api/report") else {})

    def do_POST(self):
        d = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
        if self.path == "/api/report" and "draft" in d:
            time.sleep(st["slow"])
            st["draft"] = d["draft"]; st["log"].append(("draft", d["draft"], time.monotonic()))
        elif self.path == "/api/report":
            st["draft"] = ""; st["log"].append(("report", d.get("text"), time.monotonic()))
            return self.json({"ok": True, "sent": True, "queued": 0})
        self.json({"ok": True})

    def json(self, d): self.reply(json.dumps(d).encode(), "application/json")

    def reply(self, b, kind):
        self.send_response(200); self.send_header("Content-Type", kind); self.send_header("Content-Length", str(len(b)))
        try: self.end_headers(); self.wfile.write(b)
        except OSError: pass                           # (a page closed mid-answer)

    def log_message(self, *a): pass


# carrel-panel-window's side: its message handler (the page's close message) and its close.
STUB = """window.__closed = 0;
window.webkit = { messageHandlers: { carrel: { postMessage: () => { window.__closed = performance.timeOrigin + performance.now(); } } } };"""


def main():
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Panel)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/"
    with sync_playwright() as p:
        kw = {"executable_path": os.environ["HAINT_CHROME"]} if os.environ.get("HAINT_CHROME") else {}
        b = p.chromium.launch(args=["--no-proxy-server"], **kw)

        def open_panel(tab):
            pg = b.new_page()
            pg.add_init_script(STUB)
            pg.goto(url + "#" + tab)
            pg.wait_for_timeout(400)
            return pg

        def close(pg):
            t0 = time.time() * 1000
            pg.evaluate("(typeof haintClose === 'function' ? haintClose : closePanel)()")   # (before BN: closePanel)
            pg.wait_for_function("window.__closed > 0", timeout=3000)
            return pg.evaluate("window.__closed") - t0

        # 1. A send in flight (0.2 s each), more typed during it, then closed at once.
        pg = open_panel("report")
        st["slow"] = 0.2
        first, more = "The ghost went white after going into a doc and", " back out, twice, in Dark."
        pg.type("#reporttext", first, delay=5)
        pg.wait_for_timeout(100)                       # the first send is on its way
        pg.type("#reporttext", more, delay=5)
        took = close(pg)
        saved_at_close = st["draft"]
        pg.close()
        check(saved_at_close == first + more,
              f"1. every word saved before the panel's close message ({took:.0f} ms; saved: {saved_at_close!r})")
        drafts = [t for k, t, _ in st["log"] if k == "draft"]
        check(all(first + more == d or (first + more).startswith(d) for d in drafts) and drafts[-1] == first + more,
              f"   the saves in typing order, the newest last ({len(drafts)} sends)")
        st["slow"] = 0.0
        pg = open_panel("report")
        back = pg.input_value("#reporttext")
        check(back == first + more, f"   reopened: the report holds every character, in order ({back!r})")
        pg.close()

        # 2. Opened and closed without typing: the saved draft stays.
        n = len(st["log"])
        for tab in ("home", "report"):
            pg = open_panel(tab)
            took = close(pg)
            pg.close()
        check(len(st["log"]) == n and st["draft"] == first + more,
              f"2. opened and closed without typing: no draft written, the saved one stays ({took:.0f} ms)")

        # 3. Send while a draft is on its way: the report goes after it, and the draft stays gone.
        pg = open_panel("report")
        st["slow"] = 0.4
        pg.fill("#reporttext", "")
        pg.type("#reporttext", "Short one.", delay=5)
        pg.click("#reportgo")
        pg.wait_for_function("document.getElementById('reporttext').value === ''", timeout=5000)
        pg.wait_for_timeout(600)
        kinds = [k for k, _, _ in st["log"][n:]]
        check(kinds and kinds[-1] == "report" and st["draft"] == "",
              f"3. Send with a draft on its way: the report last, no draft left ({kinds})")
        pg.close()
        b.close()
    print("FAILED: " + "; ".join(fails) if fails else "all passed")
    sys.exit(1 if fails else 0)


main()

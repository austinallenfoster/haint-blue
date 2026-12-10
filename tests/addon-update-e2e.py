#!/usr/bin/env python3
"""After a Haint Blue update, the app's pages run the new look add-on from the first start
after it, not only from the second (Austin saw 1.66's add-on, and its click offset, until a
second restart, though Chromium had already installed the new one: the page kept the old
one's script, and the new one can't take over a page the old one is in).

A real browser under a real policy, like Haint Blue's: the add-on force-installed from a
stand-in panel at 127.0.0.1:8099, and an app page open from launch (a stand-in at :8098 that
the add-on's copies here also run in; the page reports which add-on versions run in it).

Chromium doesn't switch to a new add-on while the old one is in use, and an open app page
always uses it (it asks for the look every 2 s); the new one waits for the next start.

1. The upgrade from an earlier add-on (main's, the official release's, or another git ref
   given with --from) to this one, with the panel answering only 8 seconds after the start (connection refused
   before): carrel-addon-ready, as carrel-app runs it before the window opens, puts the new
   one in place, and the page runs only the new add-on from the first moment.
2. An update installed while the writer works, just after they opened another document (a
   page only seconds old): it isn't reloaded under them (the new add-on waits for the next
   start, keyed to the browser's start, not the page's age: QA, 1.80); at the next start the
   page runs only the new one.
3. A later update found only at a start, without carrel-addon-ready (if it gave up): the new
   add-on switches itself in and reloads the page that only just opened, within 40 s.
4. The control for 2 (QA, 1.81): a profile that has started before, an update 5 s after the
   start: the add-on switches in and reloads the page once. (Case 2's profile starts once
   first too: in a brand-new profile the add-on installs after the browser started, so it
   never learns the start time, and case 2 couldn't fail.)

Needs root (or sudo) for the browser's policy folders; removes its policy file when done.
A throwaway key signs the copies, so this needs no secret.
    python3 tests/addon-update-e2e.py [--from REF] [browser binary]
"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
POLICY_DIRS = ["/etc/opt/chrome_for_testing/policies/managed", "/etc/opt/chrome/policies/managed",
               "/etc/chromium/policies/managed"]
NAME = "zz-haint-addon-update.json"
PAGE = "http://127.0.0.1:8098"


def sudo(args, data=None):
    cmd = args if os.geteuid() == 0 else ["sudo", "-n", *args]
    subprocess.run(cmd, input=data, check=True, capture_output=True)


def ext_id(pem):
    der = subprocess.run(["openssl", "pkey", "-in", pem, "-pubout", "-outform", "DER"],
                         capture_output=True, check=True).stdout
    return "".join(chr(ord("a") + int(c, 16)) for c in hashlib.sha256(der).hexdigest()[:32])


class Packer:
    def __init__(self, chrome, work):
        self.chrome, self.work, self.key = chrome, work, None

    def pack(self, src_tree, ver, fresh_ms=None):
        """A copy of the add-on as version `ver`, also running in the stand-in page, which
        marks the page with its version when it starts (and not when it stops at the
        injected-twice check)."""
        src = self.work / f"src-{ver}"
        shutil.copytree(src_tree, src)
        (src / "CLAUDE.md").unlink(missing_ok=True)
        m = json.loads((src / "manifest.json").read_text())
        m["version"] = ver
        m.pop("key", None)
        m["host_permissions"].append(PAGE + "/*")
        m["content_scripts"][0]["matches"].append(PAGE + "/*")
        (src / "manifest.json").write_text(json.dumps(m))
        for f in list(src.glob("*.js")) + list(src.glob("*.json")):
            f.write_text(f.read_text().replace("@@PORT@@", "8099"))
        bg = (src / "bg.js").read_text().replace("const PAGES = [", f'const PAGES = ["{PAGE}/*", ', 1)
        if fresh_ms:
            assert "const FRESH_PAGE_MS = 60000;" in bg
            bg = bg.replace("const FRESH_PAGE_MS = 60000;", f"const FRESH_PAGE_MS = {fresh_ms};")
        (src / "bg.js").write_text(bg)
        look = (src / "look.js").read_text()
        found = re.search(r"window\.__haintLook = [^\n]*;", look)   # the whole line
        assert found, "look.js has no injected-twice check to mark after"
        guard = found.group(0)
        mark = (guard + ' if (window.top === window) { const m = () => { const e = document.documentElement;'
                ' e.dataset.looks = ((e.dataset.looks || "") + " " + chrome.runtime.getManifest().version).trim(); };'
                ' document.documentElement ? m() : document.addEventListener("readystatechange", m, { once: true }); }')
        (src / "look.js").write_text(look.replace(guard, mark, 1))
        args = [self.chrome, "--no-sandbox", "--headless=new", f"--pack-extension={src}"]
        if self.key:
            args.append(f"--pack-extension-key={self.key}")
        subprocess.run(args, capture_output=True)
        if not self.key:
            self.key = str(self.work / "key.pem")
            shutil.move(str(src) + ".pem", self.key)
        return (self.work / f"src-{ver}.crx").read_bytes()


def serve(port, handler):
    srv = ThreadingHTTPServer(("127.0.0.1", port), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def main():
    argv = sys.argv[1:]
    ref = "origin/main"
    if argv[:1] == ["--from"]:
        ref, argv = argv[1], argv[2:]
    chrome = argv[0] if argv else (shutil.which("google-chrome") or shutil.which("chromium"))
    work = Path(tempfile.mkdtemp())
    before = work / "before"
    before.mkdir()
    subprocess.run(f"git -C {ROOT} archive {ref} assets/paper-ext | tar -x -C {before}", shell=True, check=True)
    packer = Packer(chrome, work)
    crx = {
        "90.1": packer.pack(before / "assets/paper-ext", "90.1"),        # an earlier add-on
        "90.2": packer.pack(ROOT / "assets/paper-ext", "90.2"),          # this one
        "91.1": packer.pack(ROOT / "assets/paper-ext", "91.1", 25000),   # this one, and a later one
        "91.2": packer.pack(ROOT / "assets/paper-ext", "91.2", 25000),   # (fresh pages: 25 s, not 60)
        "91.3": packer.pack(ROOT / "assets/paper-ext", "91.3", 25000),
        "92.1": packer.pack(ROOT / "assets/paper-ext", "92.1", 25000),
        "92.2": packer.pack(ROOT / "assets/paper-ext", "92.2", 25000),
    }
    eid = ext_id(packer.key)
    shipped = {"v": "90.1"}
    page = {"reports": [], "loads": 0, "go": False}
    asked = []                                   # what the browser asked the panel, and when
    notes = []                                   # the add-on's journal notes (whether pages run its script)

    class Panel(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            asked.append((time.time(), self.path.split("?")[0]))
            if self.path.startswith("/paper-update.xml"):
                body = (f"<?xml version='1.0' encoding='UTF-8'?><gupdate xmlns='http://www.google.com/update2/response' "
                        f"protocol='2.0'><app appid='{eid}'><updatecheck codebase='http://127.0.0.1:8099/paper.crx' "
                        f"version='{shipped['v']}' /></app></gupdate>").encode()
                kind = "text/xml"
            elif self.path.startswith("/paper.crx"):
                body, kind = crx[shipped["v"]], "application/x-chrome-extension"
            elif self.path.startswith("/api/look"):
                body = json.dumps({"look": "paper", "focus": False, "addon": shipped["v"], "tour": "seen"}).encode()
                kind = "application/json"
            else:
                body, kind = b"{}", "application/json"
            self.send_response(200)
            self.send_header("Content-Type", kind)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_POST(self):
            if self.path.startswith("/api/addon-note"):
                n = int(self.headers.get("Content-Length") or 0)
                notes.append((time.time(), self.rfile.read(n).decode(errors="replace")))
            self.do_GET()

    class Page(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            if not self.path.startswith("/doc"):
                self.send_response(404)
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            page["loads"] += 1
            body = (b"<!doctype html><html><head><title>A page of the app</title></head><body><p>Writing.</p><script>"
                    b"setInterval(() => fetch('/report', {method: 'POST', body: document.documentElement.dataset.looks || ''})"
                    b".then((r) => r.text()).then((t) => { if (t === 'go') location.href = '/doc?n=' + Date.now(); })"
                    b".catch(() => {}), 300);</script></body></html>")
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_POST(self):      # a report; "go" asks the page to open another document
            n = int(self.headers.get("Content-Length") or 0)
            page["reports"].append(self.rfile.read(n).decode())
            body = b"go" if page["go"] else b""
            self.send_response(200)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    panel = [serve(8099, Panel)]
    pager = serve(8098, Page)
    policy = json.dumps({"ExtensionInstallForcelist": [f"{eid};http://127.0.0.1:8099/paper-update.xml"]}).encode()
    for d in POLICY_DIRS:
        sudo(["mkdir", "-p", d])
        sudo(["sh", "-c", f"cat > {d}/{NAME}"], policy)

    def panel_down():
        panel[0].shutdown()
        panel[0].server_close()

    def panel_up_in(seconds):
        def up():
            time.sleep(seconds)
            panel[0] = serve(8099, Panel)
        threading.Thread(target=up, daemon=True).start()

    def addon_ready(prof):
        xml = work / "paper-update.xml"
        real = (ROOT / "package/usr/lib/carrel/paper-update.xml").read_text()    # its exact form
        xml.write_text(re.sub(r"appid='[a-p]+'", f"appid='{eid}'",
                              re.sub(r"(<updatecheck [^>]*version=')[0-9.]+'", rf"\g<1>{shipped['v']}'", real)))
        # The browser as this machine can run it: a CI runner (a normal user on a recent Ubuntu)
        # has no usable sandbox, so its launches here all add --no-sandbox; on a Mac, Haint Blue's
        # browser runs sandboxed, and carrel-addon-ready doesn't turn that off.
        wrapper = work / "browser"
        wrapper.write_text(f'#!/bin/sh\nexec "{chrome}" --no-sandbox "$@"\n')
        wrapper.chmod(0o755)
        t0 = time.time()
        r = subprocess.run([str(ROOT / "package/usr/lib/carrel/bin/carrel-addon-ready"), str(work / prof)],
                           env={**os.environ, "CARREL_ADDON_XML": str(xml), "CARREL_BROWSER": str(wrapper)},
                           capture_output=True, text=True, timeout=60)
        return time.time() - t0, r.stderr.strip()

    def running(seconds, prof, want, then=None):
        """Starts the browser on the app's page; returns how long until the page reported
        exactly `want` (None if it didn't within `seconds`), what it reported, and how often
        it loaded. With `then`, keeps the browser open for it afterwards."""
        page["reports"], page["loads"] = [], 0
        asked.clear()
        notes.clear()
        p = subprocess.Popen([chrome, "--headless=new", "--no-sandbox", f"--user-data-dir={work / prof}",
                              "--no-first-run", PAGE + "/doc"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        t0, got = time.time(), None
        try:
            while time.time() - t0 < seconds:
                if page["reports"] and page["reports"][-1] == want:
                    got = time.time() - t0
                    break
                time.sleep(0.3)
            if got is not None and then:
                then()
        finally:
            p.terminate()
            p.wait()
        if got is None:
            ext = work / prof / "Default/Extensions" / eid
            print(f"      (installed: {sorted(os.listdir(ext)) if ext.is_dir() else 'none'}; the browser asked the "
                  f"panel: {[(round(t - t0, 1), what) for t, what in asked]}; the add-on noted: "
                  f"{[(round(t - t0, 1), what) for t, what in notes]})", flush=True)
        seen = list(dict.fromkeys(r for r in page["reports"] if r))
        return got, seen, page["loads"]

    fail = 0

    def check(ok, what, detail=""):
        nonlocal fail
        print(("ok    " if ok else "FAIL  ") + what + (f" ({detail})" if detail else ""), flush=True)
        fail |= not ok

    try:
        # 1. The upgrade from an earlier add-on.
        t, seen, loads = running(60, "prof1", "90.1", then=lambda: time.sleep(20))
        check(t is not None, f"before: the page runs the add-on from {ref}", f"{t:.1f} s; loaded {loads}x" if t else f"saw {seen}")
        shipped["v"] = "90.2"
        panel_down()
        panel_up_in(8)
        took, said = addon_ready("prof1")
        print(f"      (carrel-addon-ready: {took:.1f} s)", flush=True)
        t, seen, loads = running(40, "prof1", "90.2")
        check(t is not None and seen == ["90.2"] and loads == 1, "first start after the upgrade, the panel up 8 s "
              "late: the page runs only the new add-on, from the first moment (no reload)", f"{t:.1f} s; saw {seen}, loaded {loads}x" if t
              else f"saw {seen}; carrel-addon-ready said: {said}")

        # 2. A later update, installed while the writer works.
        shipped["v"] = "91.1"
        t, seen, _ = running(40, "prof2", "91.1")          # the profile's first start
        check(t is not None, "a new profile gets the add-on", f"{t:.1f} s" if t else f"saw {seen}")
        quiet = {}

        def update_while_writing():
            time.sleep(28)                      # past the start
            loads0, page["go"] = page["loads"], True      # the writer opens another document
            for _ in range(40):
                if page["loads"] > loads0:
                    break
                time.sleep(0.25)
            page["go"] = False
            quiet["navigated"] = page["loads"] > loads0
            time.sleep(3)                       # 3 s into that document, an update ships
            shipped["v"] = "91.2"
            n, loads1 = len(page["reports"]), page["loads"]
            time.sleep(30)                      # the add-on asks the panel every 2 s
            quiet["seen"] = set(page["reports"][n:])
            quiet["reloaded"] = page["loads"] - loads1

        t, seen, _ = running(60, "prof2", "91.1", then=update_while_writing)
        check(t is not None and quiet.get("navigated") and quiet.get("seen") == {"91.1"} and quiet.get("reloaded") == 0,
              "an update 3 s after the writer opened another document, mid-session: the page isn't reloaded",
              f"opened: {quiet.get('navigated')}, saw {sorted(quiet.get('seen', []))}, reloaded {quiet.get('reloaded')}x")
        t, seen, loads = running(40, "prof2", "91.2")
        check(t is not None and seen == ["91.2"] and loads == 1, "the next start: the page runs only the new add-on, "
              "from the first moment (no reload)", f"{t:.1f} s; saw {seen}, loaded {loads}x" if t else f"saw {seen}")

        # 3. A later update found only at a start (carrel-addon-ready gave up).
        shipped["v"] = "91.3"
        panel_down()
        panel_up_in(8)
        t, seen, loads = running(40, "prof2", "91.3")
        check(t is not None, "a start that finds a later update itself, the panel up 8 s late: the page runs only "
              "the new add-on within 40 s", f"{t:.1f} s; saw {seen}, loaded {loads}x" if t else f"saw {seen}")

        # 4. The control for 2: an update 5 s after a start switches in.
        shipped["v"] = "92.1"
        t, seen, _ = running(40, "prof3", "92.1")          # the profile's first start
        check(t is not None, "another new profile gets the add-on", f"{t:.1f} s" if t else f"saw {seen}")
        threading.Timer(5, lambda: shipped.update(v="92.2")).start()
        t, seen, loads = running(45, "prof3", "92.2")
        check(t is not None and loads == 2, "an update 5 s after a start: the add-on switches in and reloads the "
              "page once", f"{t:.1f} s; saw {seen}, loaded {loads}x" if t else f"saw {seen}, loaded {loads}x")
    finally:
        for d in POLICY_DIRS:
            try:
                sudo(["rm", "-f", f"{d}/{NAME}"])
            except subprocess.CalledProcessError:
                pass
        for s in (panel[0], pager):
            s.shutdown()
        shutil.rmtree(work, ignore_errors=True)
    sys.exit(fail)


if __name__ == "__main__":
    main()

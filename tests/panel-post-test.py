#!/usr/bin/env python3
"""The panel's POST body limits, through the real panel's do_POST (1.81.36, report #24).

On 1.81.35 do_POST cut every body at 16,384 bytes: Docs' home page snapshots (20-40 KB) were bad
JSON, a 400 that bg.js hides, so no snapshot was ever kept. The panel's real Handler runs on a
local port here (the Host and header the panel page sends), with the routes' own functions
counting calls where they would write to the Mac:
  1. a 40,000-character snapshot (a ~40 KB body) is kept whole, and the journal says so;
  2. /api/home-snap takes a body of exactly 48 KB, refuses one byte more, unread and not kept;
  3. every other route still refuses a body over 16 KB (the route never runs), and takes 16 KB;
  4. every refused snapshot leaves one journal line saying why: too big (body or text), not JSON,
     wrong kind, text not a string, empty; a refused POST to another route names its route.
Fails before 1.81.36 (1: the snapshot is cut and refused; 2-4: no limit of its own, no lines).
Runs without a browser (static.sh): python3 -I tests/panel-post-test.py"""
import contextlib
import http.client
import importlib.machinery
import importlib.util
import io
import json
import os
import tempfile
import threading
import time
from http.server import ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
tmp = Path(tempfile.mkdtemp())
(tmp / "lib").mkdir()
(tmp / "state").mkdir()
os.environ["CARREL_LIB_DIR"] = str(tmp / "lib")
os.environ["CARREL_STATE_DIR"] = str(tmp / "state")
src = ROOT / "package/usr/lib/carrel/panel-server.py"
loader = importlib.machinery.SourceFileLoader("panel_server", str(src))
p = importlib.util.module_from_spec(importlib.util.spec_from_loader("panel_server", loader))
loader.exec_module(p)

fail = 0
journal = io.StringIO()
reports = []                                   # what /api/report's function was called with
p.save_report = lambda body: reports.append(len(str(body.get("pad", "")))) or {"ok": True}


def check(ok, what):
    global fail
    print(("ok    " if ok else "FAIL  ") + what, flush=True)
    fail |= not ok


def post(path, raw):
    """(status or None when the panel closed on the unread body, parsed answer)."""
    c = http.client.HTTPConnection("127.0.0.1", port, timeout=10)
    try:
        c.request("POST", path, body=raw, headers={"Host": f"127.0.0.1:{p.PORT}", "X-Writerdeck": "1",
                                                   "Content-Type": "application/json"})
        r = c.getresponse()
        data = r.read()
        return r.status, (json.loads(data) if data else {})
    except (OSError, http.client.HTTPException):
        return None, {}
    finally:
        c.close()


def said(fragment, seconds=3):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        if fragment in journal.getvalue(): return True
        time.sleep(0.02)
    return False


def pad_to(prefix, size):
    """A valid JSON object of exactly `size` bytes: `prefix` (an object's start, no closing brace) and spaces."""
    raw = prefix + "}"
    assert len(raw) <= size
    return (prefix + " " * (size - len(raw)) + "}").encode()


srv = ThreadingHTTPServer(("127.0.0.1", 0), p.Handler)
srv.daemon_threads = True
port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()

with contextlib.redirect_stderr(journal):
    # 1. the real size: 40,000 characters (look.js's and bg.js's cap), a body of about 40 KB
    text = ("div.docs-homescreen > ul.list[row=12] pos=static z=auto\n" * 800)[:40000]
    raw = json.dumps({"kind": "rest", "text": text}).encode()
    check(16384 < len(raw) <= 49152, f"the test body is a real snapshot's size ({len(raw)} bytes)")
    st, ans = post("/api/home-snap", raw)
    check(st == 200 and ans.get("ok") is True, f"1. a 40,000-character snapshot is accepted (status {st})")
    check(len(p.HOME_SNAPS.get("rest", "")) > 40000, "1. and kept whole (not cut at 16,384)")
    check(said(f"snapshot (rest): {text.count(chr(10)) + 1} lines, 40000 characters"), "1. and the journal line says what was kept")

    # 2. its own limit: 49,152 bytes pass, one more is refused unread
    kept = dict(p.HOME_SNAPS)
    st, ans = post("/api/home-snap", pad_to('{"kind":"menu","text":"x"', 49152))
    check(st == 200 and ans.get("ok") is True and "menu" in p.HOME_SNAPS, f"2. a body of exactly 48 KB passes (status {st})")
    st, ans = post("/api/home-snap", pad_to('{"kind":"hover","text":"x"', 49153))
    check(st in (413, None) and "hover" not in p.HOME_SNAPS, f"2. one byte more is refused and not kept (status {st})")
    check(said("snapshot refused: a body of 49153 bytes is over its 49152-byte limit"), "2. and the journal says it was too big")

    # 3. every other route keeps 16 KB
    st, ans = post("/api/report", pad_to('{"pad":"x"', 16384))
    check(st == 200 and reports == [1], f"3. a report body of 16,384 bytes still goes through (status {st}, calls {reports})")
    st, ans = post("/api/report", pad_to('{"pad":"x"', 16385))
    check(st in (413, None) and reports == [1], f"3. 16,385 bytes: refused, the route never ran (status {st}, calls {reports})")
    check(said("refused POST /api/report: a body of 16385 bytes is over its 16384-byte limit"), "3. and the journal names the route")
    st, ans = post("/api/look", pad_to('{"look":"dark","pad":"x"', 40000))
    check(st in (413, None) and p.look_status()["look"] != "dark", f"3. a look change over 16 KB is refused too (status {st})")

    # 4. each refusal says why
    st, ans = post("/api/home-snap", b'{"kind": "rest", "text": ')
    check(st == 400 and said("snapshot refused: the body isn't a JSON object"), f"4. not JSON: a line (status {st})")
    st, ans = post("/api/home-snap", json.dumps({"kind": "bogus", "text": "x"}).encode())
    check(ans.get("ok") is False and said("snapshot refused: kind bogus isn't one of rest, hover, menu"), "4. wrong kind: a line")
    st, ans = post("/api/home-snap", json.dumps({"kind": "rest", "text": "y" * 40001}).encode())
    check(ans.get("ok") is False and said("snapshot refused: (rest) 40001 characters, not 1 to 40000"), "4. 40,001 characters: a line")
    st, ans = post("/api/home-snap", json.dumps({"kind": "rest", "text": 7}).encode())
    check(ans.get("ok") is False and said("snapshot refused: (rest) the text isn't a string"), "4. text not a string: a line")
    st, ans = post("/api/home-snap", json.dumps({"kind": "hover", "text": ""}).encode())
    check(ans.get("ok") is False and said("snapshot refused: (hover) 0 characters, not 1 to 40000"), "4. empty text: a line")
    check("hover" not in p.HOME_SNAPS and p.HOME_SNAPS["rest"] == kept["rest"], "4. none of the refused ones was kept, the kept one stayed")

srv.shutdown()
raise SystemExit(fail)

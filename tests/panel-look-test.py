#!/usr/bin/env python3
"""The panel's look (/api/look): the saved look, and an add-on waiting on a change (QA,
1.81.18: apps follow Cmd+Option+E within a second, not at the two-second checks). A look file
that's missing means Paper (a new install); one that can't be read means no look, so the apps
keep theirs rather than turn Paper."""
import importlib.machinery
import importlib.util
import os
import tempfile
import threading
import time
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


def check(ok, what):
    global fail
    print(("ok    " if ok else "FAIL  ") + what)
    fail |= not ok


check(p.look_status()["look"] == "paper", "no look file yet: Paper")
p.set_look({"look": "dark"})
s = p.look_status()
check(s["look"] == "dark" and s["stamp"] == "dark/on", f"the look and its stamp ({s['stamp']})")

t0 = time.monotonic()
r = p.wait_look("paper/on", seconds=5)
check(time.monotonic() - t0 < 0.5 and r["look"] == "dark", "a stale stamp: answered at once")

t0 = time.monotonic()
threading.Timer(0.3, lambda: p.set_look({"look": "paper"})).start()
r = p.wait_look("dark/on", seconds=5)
dt = time.monotonic() - t0
check(r["look"] == "paper" and dt < 0.8, f"waiting: answered as the look changes ({dt:.2f} s)")

threading.Timer(0.3, lambda: p.set_look({"focus": False})).start()
r = p.wait_look("paper/on", seconds=5)
check(r["focus"] is False and r["stamp"] == "paper/off", "and as focus mode changes")

t0 = time.monotonic()
r = p.wait_look("paper/off", seconds=0.5)
check(0.4 < time.monotonic() - t0 < 1.5 and r["look"] == "paper", "nothing changes: answered after the wait")

# A look file that's there but can't be read (not a missing one): no look, and it's logged,
# once: a waiting add-on asks ten times a second (QA, 1.81.20: the journal flooded).
import contextlib
import io
look = Path(p.LOOK_FILE)
look.unlink()
look.mkdir()                       # (reading a folder fails with IsADirectoryError, an OSError)
err = io.StringIO()
with contextlib.redirect_stderr(err):
    check(p.look_status()["look"] is None, "a look file that can't be read: no look, not Paper")
    p.wait_look("None/on", seconds=0.6)
n = err.getvalue().count("the look file can't be read")
check(n == 1, f"and why is logged once, however often it's asked ({n} lines)")
look.rmdir()
check(p.look_status()["look"] == "paper", "a missing look file: Paper")
look.mkdir()
err = io.StringIO()
with contextlib.redirect_stderr(err):
    p.look_status()
check(err.getvalue().count("can't be read") == 1, "unreadable again after that: logged again")
look.rmdir()

# A new look: the screen around the apps follows at once (the panel has carrel-paper apply run in
# the writer's session), not at carrel-watch's next check; the same look again, or focus mode
# alone, changes nothing there (QA, 1.81.20).
follows = []
p.screen_follows = lambda: follows.append(1)
p.set_look({"look": "dark"})
p.set_look({"look": "dark"})
p.set_look({"focus": True})
p.set_look({"look": "paper", "focus": False})
check(len(follows) == 2, f"the screen follows each new look, only then ({len(follows)} of 2)")

# The add-on switching at a start: a journal line, sites only (QA, 1.81.18).
err = io.StringIO()
with contextlib.redirect_stderr(err):
    ok = p.addon_note({"event": "switched", "version": "2.15", "pages": ["docs.google.com", "https://docs.google.com/document/d/x"]})
check(ok == {"ok": True} and "switched in at the browser's start; reloaded 1 page (docs.google.com)" in err.getvalue()
      and "/document/" not in err.getvalue(), f"the add-on's switch is logged, sites only ({err.getvalue().strip()})")
check(p.addon_note({"event": "anything", "version": "2.15"}) == {"ok": False}, "an unknown event is refused")
# Whether the app's pages run the add-on's script 10 s after a start (QA, 1.81.20).
err = io.StringIO()
with contextlib.redirect_stderr(err):
    a = p.addon_note({"event": "start-pages", "version": "2.18", "count": 2, "pages": ["docs.google.com"]})
    b = p.addon_note({"event": "start-pages", "version": "2.18", "count": 1, "pages": []})
check(a == b == {"ok": True} and "2 app pages open 10 s after the browser's start; 1 without the add-on's script (docs.google.com)"
      in err.getvalue() and "1 app page open 10 s after the browser's start; all run its script" in err.getvalue(),
      f"the app's pages after a start are logged ({err.getvalue().strip()})")

# The add-on's worker reporting its state (QA, AD on 1.81.24): one printable line each, capped.
err = io.StringIO()
with contextlib.redirect_stderr(err):
    a = p.addon_note({"event": "worker", "version": "2.21", "line": "pre-paint dark/on: registered: pre-doc, pre-frame, pre-top"})
    b = p.addon_note({"event": "worker", "version": "2.21", "line": "two\nlines \u2192 and more"})
    c = p.addon_note({"event": "worker", "version": "2.21"})
check(a == b == {"ok": True} and c == {"ok": False}
      and "look add-on 2.21 worker: pre-paint dark/on: registered: pre-doc, pre-frame, pre-top" in err.getvalue()
      and "worker: two?lines ? and more" in err.getvalue(), f"the worker's lines are logged, one printable line each ({err.getvalue().strip()})")
p.WORKER_LINES = 399
with contextlib.redirect_stderr(io.StringIO()):
    a = p.addon_note({"event": "worker", "version": "2.21", "line": "x"})
    b = p.addon_note({"event": "worker", "version": "2.21", "line": "y"})
check(a == {"ok": True} and b == {"ok": False}, "at most 400 worker lines per panel run")

# H, the hover-lag test (QA on 1.81.29): the keyholder's /var/lib/carrel/hover-test, read at each
# ask; absent, unreadable or anything else: "a". Its lines: the mode and numbers only, capped.
hf = tmp / "state" / "hover-test"
s = p.look_status()
check(s["hover"] == "a" and s["hoverSet"] is False, "no hover-test file: a, not set")
base = s["stamp"]
stamps = {base}
for text, want, is_set in (("off\n", "off", True), ("None", "none", True), ("a", "a", True), ("b", "b", True), ("loud", "a", False)):
    hf.write_text(text)
    s = p.look_status()
    check(s["hover"] == want and s["hoverSet"] is is_set, f"hover-test {text.strip()!r}: {want}, set {is_set}")
    stamps.add(s["stamp"])
# The stamp names the mode while the file sets it (QA on 1.81.30: the pages heard of a change only
# at a reload that may not have happened): off, none, a and b set apart, junk the same as no file.
check(len(stamps) == 5 and s["stamp"] == base, f"the stamp changes with the hover-test file ({sorted(stamps)})")
hf.write_text("off")
st = p.look_stamp()
t0 = time.monotonic()
threading.Timer(0.3, lambda: hf.write_text("none")).start()
r = p.wait_look(st, seconds=5)
dt = time.monotonic() - t0
check(r["hover"] == "none" and r["stamp"] != st and dt < 0.8, f"a held ask answers as the hover-test file changes ({dt:.2f} s)")
threading.Timer(0.3, hf.unlink).start()
r = p.wait_look(r["stamp"], seconds=5)
check(r["hover"] == "a" and r["hoverSet"] is False and r["stamp"] == base, "and as it's removed")
hf.mkdir()
check(p.look_status()["hover"] == "a" and p.look_status()["hoverSet"] is False, "an unreadable hover-test: a, not set")
hf.rmdir()
line = "hover docs off: raf 290 p50 17 p95 33 max 50 >33 4 | event 12 p50 24 p95 40 max 56 | loaf 3 style+layout 120 ms script 30 ms | look none"
err = io.StringIO()
with contextlib.redirect_stderr(err):
    a = p.addon_note({"event": "hover", "version": "2.26", "line": line})
    b = p.addon_note({"event": "hover", "version": "2.26", "line": "hover docs off: a title\nwith a line"})
    c = p.addon_note({"event": "hover", "version": "2.26", "line": "nav tab 1: something else"})
check(a == {"ok": True} and b == c == {"ok": False} and err.getvalue().strip() == "carrel-panel: look add-on 2.26 " + line,
      f"a hover line in the journal as look.js sends it; anything else refused ({err.getvalue().strip()})")
with contextlib.redirect_stderr(io.StringIO()):
    a = p.addon_note({"event": "hover", "version": "2.28", "line": "hover docs b: page start | look fine 40 parts 3 fills 0 bare | passes 1 p50 6 max 6"})
check(a == {"ok": True}, "a hover line from mode b (QA, H-D)")
p.HOVER_LINES = 599
with contextlib.redirect_stderr(io.StringIO()):
    a = p.addon_note({"event": "hover", "version": "2.26", "line": line})
    b = p.addon_note({"event": "hover", "version": "2.26", "line": line})
check(a == {"ok": True} and b == {"ok": False}, "at most 600 hover lines per panel run")

raise SystemExit(fail)

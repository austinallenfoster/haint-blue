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

# A look file that's there but can't be read (not a missing one): no look, and it's logged.
look = Path(p.LOOK_FILE)
look.unlink()
look.mkdir()                       # (reading a folder fails with IsADirectoryError, an OSError)
check(p.look_status()["look"] is None, "a look file that can't be read: no look, not Paper")
look.rmdir()
check(p.look_status()["look"] == "paper", "a missing look file: Paper")

# The add-on switching at a start: a journal line, sites only (QA, 1.81.18).
import contextlib
import io
err = io.StringIO()
with contextlib.redirect_stderr(err):
    ok = p.addon_note({"event": "switched", "version": "2.15", "pages": ["docs.google.com", "https://docs.google.com/document/d/x"]})
check(ok == {"ok": True} and "switched in at the browser's start; reloaded 1 page (docs.google.com)" in err.getvalue()
      and "/document/" not in err.getvalue(), f"the add-on's switch is logged, sites only ({err.getvalue().strip()})")
check(p.addon_note({"event": "anything", "version": "2.15"}) == {"ok": False}, "an unknown event is refused")

raise SystemExit(fail)

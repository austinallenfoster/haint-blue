#!/usr/bin/env python3
"""Writer's windows after a crash. LibreOffice's recovery window calls itself "soffice", not
libreoffice-…: before 1.81, sway's rule for Writer's screen missed it, so it opened on whatever
screen was showing (behind Docs on the 11" Air), LibreOffice waited for an answer nobody saw,
and Writer never came up. writer.conf's WINDOW now covers it; carrel-writer notes (and never
moves: 1.80's moving flickered) any LibreOffice window that still opens elsewhere.
The real windows: tests/writer-lab.sh (CI) crashes Writer and checks where its recovery window
opens."""
import importlib.machinery
import importlib.util
import os
import re
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
home = Path(tempfile.mkdtemp())
os.environ["HOME"] = str(home)
os.environ["XDG_RUNTIME_DIR"] = str(home)
src = ROOT / "package/usr/lib/carrel/bin/carrel-writer"
loader = importlib.machinery.SourceFileLoader("carrel_writer", str(src))
w = importlib.util.module_from_spec(importlib.util.spec_from_loader("carrel_writer", loader))
loader.exec_module(w)

fail = 0


def check(ok, what):
    global fail
    print(("ok    " if ok else "FAIL  ") + what)
    fail |= not ok


# writer.conf's WINDOW: the pattern sway's assign rule and the startup logo use (sway's
# regular expressions are PCRE; these patterns read the same in Python).
conf = (ROOT / "package/usr/lib/carrel/apps/writer.conf").read_text()
pattern = re.search(r'^WINDOW="([^"]+)"', conf, re.M).group(1)
for app in ("libreoffice-writer", "libreoffice-startcenter", "soffice"):
    check(re.search(pattern, app) is not None, f"Writer's screen takes {app!r}")
for app in ("chromium", "chrome-docs.google.com__-Default", "io.carrel.writer-tabs", "soffice-other"):
    check(re.search(pattern, app) is None, f"Writer's screen doesn't take {app!r}")


def view(cid, pid, app, kind="con"):
    return {"id": cid, "type": kind, "pid": pid, "app_id": app, "nodes": [], "floating_nodes": []}


def ws(name, nodes=(), floating=()):
    return {"type": "workspace", "name": name, "nodes": list(nodes), "floating_nodes": list(floating)}


tree = {"type": "root", "nodes": [{"type": "output", "nodes": [
    ws("docs", [view(1, 100, "chrome-docs.google.com__-Default")], [view(2, 200, "soffice")]),
    ws("writer", [view(3, 200, "libreoffice-writer")]),
    ws("word", [view(4, 200, "libreoffice-startcenter")]),
    ws("__i3_scratch", [], [view(5, 200, "soffice")]),
]}], "floating_nodes": []}
strays = w.stray_windows(tree, is_lo=lambda pid: pid == 200)
check(strays == [(2, "soffice", "docs"), (4, "libreoffice-startcenter", "word")],
      f"LibreOffice's windows off Writer's screen are found, with their screen: {strays}")
check(w.stray_windows(tree, is_lo=lambda pid: False) == [], "other programs' windows are left alone")
check(w.is_libreoffice(os.getpid()) is False, "this test isn't LibreOffice")
check(not hasattr(w, "gather_strays"), "nothing moves LibreOffice's windows (1.80's moving flickered)")
sys.exit(fail)

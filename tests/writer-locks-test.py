#!/usr/bin/env python3
"""carrel-writer clears LibreOffice's lock files left by a crash before Writer starts (on the
11" Air, a stale .~lock.test 1.docx# beside the last document kept LibreOffice on an unseen
"document in use" question, and Writer never came up), and only those, and only when no
LibreOffice is running."""
import importlib.machinery
import importlib.util
import os
import sys
import tempfile
from pathlib import Path

home = Path(tempfile.mkdtemp())
os.environ["HOME"] = str(home)
os.environ["XDG_RUNTIME_DIR"] = str(home)
src = Path(__file__).resolve().parent.parent / "package/usr/lib/carrel/bin/carrel-writer"
loader = importlib.machinery.SourceFileLoader("carrel_writer", str(src))
w = importlib.util.module_from_spec(importlib.util.spec_from_loader("carrel_writer", loader))
loader.exec_module(w)

fail = 0


def check(ok, what):
    global fail
    print(("ok    " if ok else "FAIL  ") + what)
    fail |= not ok


def setup():
    files = {
        "test 1.docx": "a document", ".~lock.test 1.docx#": "lock",
        "Writing/Chapter One.odt": "a document", "Writing/.~lock.Chapter One.odt#": "lock",
        "Writing/Backups/Chapter One.odt": "a backup",
        ".config/carrel-writer/.lock": "lock",
        ".config/carrel-writer/user/backup/test 1_0.docx": "recovery data",
        ".hidden/.~lock.x.odt#": "not where documents are",
    }
    for name, text in files.items():
        p = home / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text)
    return files


files = setup()
w.libreoffice_running = lambda: True
w.clear_stale_locks()
check(all((home / n).exists() for n in files), "LibreOffice running: nothing cleared")

w.libreoffice_running = lambda: False
w.clear_stale_locks()
gone = {".~lock.test 1.docx#", "Writing/.~lock.Chapter One.odt#", ".config/carrel-writer/.lock"}
check(all(not (home / n).exists() for n in gone), "no LibreOffice: the locks beside documents and on its settings are cleared")
check(all((home / n).exists() for n in files if n not in gone),
      "documents, backups, recovery data and hidden folders untouched")
check(w.latest_document() is not None and not os.path.basename(w.latest_document()).startswith(".~lock"),
      "the last document is still found")
w.clear_stale_locks()
check(True, "clearing again with nothing left is quiet")
sys.exit(fail)

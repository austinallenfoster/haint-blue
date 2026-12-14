#!/usr/bin/env python3
"""Report a problem (the panel's /api/report): a report is kept on the Mac first, then sent to
the report service (tools/report-worker) whenever the Mac is online, oldest first. Offline, or
"too many today" (429), it waits; a report the service will never take (400, 413) is set aside
so it doesn't hold up the rest. Sent with the version, the Mac's model and Haint Blue's logs.
The service itself: node tools/report-worker/test.mjs."""
import importlib.machinery
import importlib.util
import io
import json
import os
import sys
import tempfile
import urllib.error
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


ran = []


def fake_run(args, timeout=45):
    ran.append(args)
    if args[0] == "dpkg-query":
        return 0, "1.81.4", ""
    if args[0] == "journalctl":
        return 0, "2026-12-08T09:00:00-0600 mac carrel-app[1]: started docs\n", ""
    return 0, "", ""


p.run = fake_run
p.mac_model = lambda: "MacBookAir7,2"

answers = []          # what the service answers, one per request: a status, or "offline"
sent = []


class Reply(io.BytesIO):
    status = 200

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def fake_urlopen(req, timeout=0):
    a = answers.pop(0) if answers else "offline"
    if a == "offline":
        raise urllib.error.URLError("no network")
    if a != 200:
        raise urllib.error.HTTPError(req.full_url, a, "no", {}, io.BytesIO(b"{}"))
    sent.append(json.loads(req.data))
    check(req.headers.get("X-haint-blue") == "1", "the request says it's from Haint Blue")
    return Reply(b'{"ok": true}')


p.urllib.request.urlopen = fake_urlopen
reports = tmp / "state/reports"
waiting = lambda: sorted(x.name for x in reports.glob("*.json")) if reports.exists() else []

# Nothing written: nothing kept.
r = p.save_report({"text": "   "})
check(not r["ok"] and not waiting(), "an empty report is refused, nothing kept")

# No service set (no report-url in the package): kept on the Mac.
r = p.save_report({"text": "Writer froze when I closed the lid"})
check(r["ok"] and not r["sent"] and r["queued"] == 1 and len(waiting()) == 1, "with no service, the report waits on the Mac")
kept = json.loads((reports / waiting()[0]).read_text())
check(kept["version"] == "1.81.4" and kept["model"] == "MacBookAir7,2" and "started docs" in kept["logs"],
      "it carries the version, the Mac's model and Haint Blue's logs")
check(any(a[0] == "journalctl" and "-u" in a for a in ran) and any(a[0] == "journalctl" and "-t" in a for a in ran),
      "the logs: Haint Blue's services and its own programs")
check(oct(reports.stat().st_mode & 0o777) == "0o700", "the reports folder is the panel's alone")

(tmp / "lib/report-url").write_text("https://reports.example.workers.dev\n")

# Offline: still waits.
r = p.save_report({"text": "Second problem"})
check(r["ok"] and not r["sent"] and r["queued"] == 2, "offline, both wait")

# Online: both go, oldest first.
answers[:] = [200, 200]
check(p.send_reports() and not waiting(), "back online, both are sent")
check([s["text"] for s in sent] == ["Writer froze when I closed the lid", "Second problem"], "oldest first")

# Sent straight away when online.
answers[:] = [200]
r = p.save_report({"text": "Third"})
check(r["sent"] and r["queued"] == 0, "online, a new report goes at once")

# Too many today: waits for later.
answers[:] = [429]
r = p.save_report({"text": "Fourth"})
check(not r["sent"] and len(waiting()) == 1, "429: the report waits")

# One the service will never take is set aside, and the next still goes.
bad = reports / waiting()[0]
answers[:] = [400]
r = p.save_report({"text": "Fifth"})
answers[:] = [200]
check(p.send_reports() and not waiting(), "a refused report doesn't hold up the next")
check(bad.with_suffix(".rejected").exists(), "the refused one is set aside, not lost")

# One report the service keeps turning down (not 400/413) doesn't hold up later ones, and
# after a week it's set aside (QA, 1.81.6: the sender stopped at the first failure).
answers[:] = [500]
p.save_report({"text": "Always refused"})
stuck = reports / waiting()[0]
answers[:] = [500, 200]
r = p.save_report({"text": "After the stuck one"})
check(sent[-1]["text"] == "After the stuck one" and waiting() == [stuck.name], "a stuck report doesn't hold up the next")
os.utime(stuck, (stuck.stat().st_atime, stuck.stat().st_mtime - 8 * 86400))
answers[:] = [500]
check(p.send_reports() and not waiting() and stuck.with_suffix(".rejected").exists(), "after a week it's set aside")
# The service not set up (503) or too busy (429): everything waits, nothing set aside.
answers[:] = [503]
r = p.save_report({"text": "Service not set up"})
check(not r["sent"] and len(waiting()) == 1, "503: the report waits")
answers[:] = [200]
p.send_reports()

# Document names don't go with a report (Writer's log names what it saved), nor the session's
# own log (greetd: the apps' output).
names = p.without_names("10:01 closing for the shutdown: saved Before the restart.docx\n"
                        "10:02 opened /home/writer/Writing/My Novel (draft 2).odt\n"
                        "10:03 starting Writer (look dark, focus on, no network)")
check("Before the restart" not in names and "My Novel" not in names and "starting Writer (look dark" in names,
      "document names are taken out of the logs, the rest kept")
# Names with an apostrophe or a colon (QA, 1.81.12: "Grandma'<a document>"), curly quotes too.
names = p.without_names("10:04 opened /home/writer/Writing/Grandma's recipes.docx\n"
                        "10:05 a window: Ch. 1: Home.odt \u2014 LibreOffice Writer\n"
                        "10:06 opened Grandma\u2019s letters.odt\n"
                        "10:07 focus on (from the panel)")
check("Grandma" not in names and "Ch. 1" not in names and "Home" not in names and "focus on (from the panel)" in names,
      "names with an apostrophe or a colon are taken out whole")
# QA, 1.81.14: the close's counts stay; a name with quotes goes whole; a line keeps its time and
# program though a name in it has no slash before it.
names = p.without_names("10:08 closing for the shutdown: saved 2 documents, 1 new one into Writing\n"
                        "10:09 opened The \"Big\" Chapter.docx\n"
                        "2026-12-09T08:23:44-06:00 writerdeck carrel-writer[813]: opened My poem.docx\n"
                        "08:24:16 closing for the shutdown: saved a new document as Notes.odt")
check("saved 2 documents, 1 new one into Writing" in names and "Big" not in names and "Chapter" not in names
      and "2026-12-09T08:23:44-06:00 writerdeck carrel-writer[813]: " in names and "My poem" not in names
      and "08:24:16 closing for the shutdown: saved a new document as <a document>" in names and "Notes" not in names,
      "counts kept, quoted names out whole, each line's time and program kept")
names = p.without_names("08:20:01 Writer saved before every shutdown.\n08:20:02 saved My Novel.docx, then closed")
check("Writer saved before every shutdown." in names and "My Novel" not in names and "saved <a document>, then closed" in names,
      f"only a name with a document's extension goes ({names!r})")
# Docs' layout snapshots from the look add-on go with a report, the last six (QA, 1.81.14).
for i in range(8):
    p.keep_layout({"snap": {"at": 3, "n": i, "covered": i == 7, "hit": "div#docs-editor-container"}})
logs = p.report_logs()
check("== Docs' layout" in logs and '"n":7' in logs and '"covered":true' in logs and '"n":1,' not in logs,
      "the last six layout snapshots go with a report")
check(p.keep_layout({"snap": "words"}) == {"ok": False}, "a snapshot that isn't one is refused")
# QA on 1.81.33, A1: Docs' home page's structure (hover test b), the newest of each of its three
# moments, in a report within its own room: rest in full (numbered), hover and menu as the lines
# that differ; the report's logs still 48 KB at most, and the whole report under what the report
# service (60 KB) and GitHub (65,536 characters an issue) take, even with the journal full.
check(p.report_logs().find("home page snapshot") < 0, "no snapshot section without snapshots")
rest = "home snapshot rest | add-on 2.30\n" + "\n".join(f"{d % 16} div.row{d} block @0,{d},900,52 m:fine=3s" for d in range(560))
check(p.keep_home_snap({"kind": "rest", "text": "old"})["ok"] and p.keep_home_snap({"kind": "rest", "text": rest})["ok"], "the rest moment is kept, newest wins")
check(p.keep_home_snap({"kind": "hover", "text": rest.replace("div.row40 block", 'div.row40 block bg#f1f3f4 "x\\')})["ok"], "the hover moment is kept")
check(p.keep_home_snap({"kind": "other", "text": rest}) == {"ok": False} and p.keep_home_snap({"kind": "menu", "text": "x" * 40001}) == {"ok": False},
      "another kind, or one too long, is refused")
JFULL = "\n".join(f"2026-12-13T10:{i // 60:02d}:{i % 60:02d}.000000-06:00 mac carrel-panel[9]: look add-on 2.30 hover docs b: raf 9 p50 17 \"q\"" for i in range(900))
p.run = lambda args, timeout=45: (0, JFULL, "") if args[0] == "journalctl" else fake_run(args, timeout)
logs = p.report_logs()
p.run = fake_run
snap = logs.split("== Docs' home page snapshot", 1)[-1]
check("-- rest:\n   1 " in snap and "  41 7 div.row39" in snap and "-- menu: none" in snap,
      "the snapshot: rest numbered, menu none yet")
hv = snap.split("-- hover:\n", 1)[-1].split("\n-- menu", 1)[0]
check("@@" in hv and "+8 div.row40 block bg#f1f3f4 'x'" in hv and len(hv) < 400 and '"' not in snap and "\\" not in snap,
      f"the hover moment as the lines that differ, quotes and backslashes plain ({len(hv)} characters)")
check(len(logs) <= 48000 and len(snap) <= p.SNAP_REPORT and "[cut:" in snap and logs.count("hover docs b: raf") > 100,
      f"the logs stay within 48 KB ({len(logs)}), the snapshot within its room ({len(snap)}), cut with a note, the journal kept")
whole = json.dumps({"id": "x" * 30, "text": "w" * 4000, "version": "1.81.34", "model": "MacBookAir7,1", "made": "2026-12-13T10:00:00-0600", "logs": logs})
check(len(whole) <= 60000, f"a full report fits the report service's 60 KB ({len(whole)})")
p.HOME_SNAPS.clear()
# BA (QA on 1.81.31): the journal in its own order, to the microsecond: the same second's lines
# came out alphabetically (sorted(set()) on short-iso). Both calls' entries merged by time, one kept
# of an entry both found, a message's further lines kept with it.
J = {"-u": "2026-12-13T10:21:39.100000-06:00 mac carrel-panel[9]: docs redirect: on\n"
           "2026-12-13T10:21:39.900000-06:00 mac carrel-panel[9]: docs redirect: off\n"
           "    a second line of off\n",
     "-t": "2026-12-13T10:21:39.500000-06:00 mac carrel-app[1]: started docs\n"
           "2026-12-13T10:21:39.100000-06:00 mac carrel-panel[9]: docs redirect: on\n"}
def journal_run(args, timeout=45):
    ran.append(args)
    if args[0] == "journalctl":
        return 0, J["-u" if "-u" in args else "-t"], ""
    return fake_run(args, timeout)
p.run = journal_run
logs = p.report_logs()
p.run = fake_run
body = logs.split("== journal (Haint Blue, this start) ==\n", 1)[1].split("\n== ", 1)[0]
want = ["redirect: on", "started docs", "redirect: off", "    a second line of off"]
at = [body.find(x) for x in want]
check(all(a >= 0 for a in at) and at == sorted(at) and body.count("redirect: on") == 1
      and all("short-iso-precise" in a for a in ran if a[0] == "journalctl"),
      f"the journal in its order, to the microsecond, once each ({body!r})")
check(not any("greetd" in a for a in ran if a[0] == "journalctl"), "the session's own log isn't sent")

# A half-written report is kept as it's typed (the panel closes when you click away) and goes
# once the report is sent.
p.save_report({"draft": "Half a thou"})
check(p.report_draft() == "Half a thou", "a half-written report is kept")
answers[:] = [200]
p.save_report({"text": "Half a thought, finished"})
check(p.report_draft() == "", "sending it clears the draft")
html_js = (ROOT / "package/usr/lib/carrel/panel.html").read_text()
check('addEventListener("input", () => { draftTyped = true; keepDraft(); })' in html_js and "r.draft" in html_js,
      "the page keeps the draft as it's typed and brings it back")
# BN (QA on 1.81.33): every way the window closes but the page's own message, the page's window.close()
# and a crash goes through close_panel, which lets the page save the draft first (haintClose), with
# a 600 ms cap. (The page's side: tests/panel-draft-test.py, in CI's look-real.yml.)
win = (ROOT / "package/usr/lib/carrel/bin/carrel-panel-window").read_text()
quits = [l.strip() for l in win.split("\n") if "self.quit()" in l]
check("window.haintClose = closePanel" in html_js and "haintClose()" in win and "GLib.timeout_add(600" in win
      and "self.close_panel()" in win.split("def on_key", 1)[1].split("def ", 1)[0]
      and "self.close_panel()" in win.split("def close_if_away", 1)[1].split("def ", 1)[0]
      and len(quits) == 6, f"the panel window: Esc and a click away close through the page's draft save ({len(quits)} quits)")

# Long words are cut to what the service takes.
answers[:] = [200]
p.save_report({"text": "x" * 9000})
check(len(sent[-1]["text"]) == 4000, "a report's words: at most 4000 characters")

# No https address: never sent anywhere.
(tmp / "lib/report-url").write_text("http://reports.example\n")
check(p.report_url() == "", "only an https address is used")

# The panel's page asks the panel for the count.
html = (ROOT / "package/usr/lib/carrel/panel.html").read_text()
check('data-go="report"' in html and 'id="tab-report"' in html and '"/api/report"' in html, "the panel has the page and its row")

sys.exit(fail)

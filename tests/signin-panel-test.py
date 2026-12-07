#!/usr/bin/env python3
"""The panel service's sign-in sites (signin.html calls these): the keyholder's password is
asked for once a keyholder is set, a wrong one counts towards the wait, only site names are
accepted, and an allowed site runs `carrel allow-signin`."""
import importlib.util
import json
import os
import sys
import tempfile

d = tempfile.mkdtemp()
calls = os.path.join(d, "calls")
fake = os.path.join(d, "carrel")
with open(fake, "w") as fh:
    fh.write(f"#!/bin/sh\necho \"$@\" >> {calls}\n[ \"$2\" = fail.example.com ] && {{ echo 'ERROR: no' >&2; exit 1; }}\n"
             f"echo \"$2\" >> {d}/sites\n")
os.chmod(fake, 0o755)
os.environ.update(CARREL_CMD=fake, CARREL_SIGNIN_SITES=os.path.join(d, "sites"), CARREL_STATE_DIR=d)
spec = importlib.util.spec_from_file_location("panel", os.path.join(os.path.dirname(__file__), "..", "package/usr/lib/carrel/panel-server.py"))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

state = {"locked": True, "tries": []}
m.locked = lambda: state["locked"]
m.password_wait = lambda: 0
m.password_ok = lambda user, pw: pw == "right"
m._note_try = lambda ok: state["tries"].append(ok)
m.admin_user = lambda: "keeper"
fail = 0


def expect(what, cond):
    global fail
    print(("ok    " if cond else "FAIL  ") + what)
    fail |= not cond


r = m.allow_signin("login.school.edu", "wrong")
expect("a wrong keyholder password: refused, counted, nothing run",
       not r["ok"] and "keyholder" in r["error"] and state["tries"] == [False] and not os.path.exists(calls))
r = m.allow_signin("Login.School.EDU.", "right")
expect("the right one: carrel allow-signin login.school.edu",
       r == {"ok": True, "host": "login.school.edu"} and open(calls).read() == "allow-signin login.school.edu\n")
r = m.allow_signin("login.school.edu", "")
expect("already allowed: no password needed, nothing run again", r["ok"] and open(calls).read().count("\n") == 1)
for bad in ("*", "localhost", "file:///etc", "a b.com", "x" * 300 + ".com", "evil.com\nfile://*"):
    r = m.allow_signin(bad, "right")
    expect(f"not a site name refused: {bad[:20]!r}", not r["ok"])
state["locked"] = False
r = m.allow_signin("sso.example.org", "")
expect("no keyholder yet: allowed without a password", r["ok"] and "sso.example.org" in m.signin_sites())
r = m.allow_signin("fail.example.com", "")
expect("carrel's error shown", not r["ok"] and r["error"].endswith("ERROR: no"))
st = m.signin_status()
expect("status: the sites, locked, the wait", st == {"sites": ["login.school.edu", "sso.example.org"], "locked": False, "wait": 0})
r = m.switch_app("excel")
expect("switching to an app that isn't there refused", not r["ok"])
sys.exit(fail)

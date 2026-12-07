#!/usr/bin/env python3
"""A school's or company's own sign-in page, from start to finish, in a real browser under a
real lock (a managed browser policy like Haint Blue's): the refused sign-in comes to the
add-on's page, which names the site; a wrong keyholder password is refused; the right one
allows it (here a stand-in panel rewrites the policy, as `carrel allow-signin` does); and the
page goes back to the sign-in, which the browser now opens.

Needs Playwright and root (or sudo) to write the browser's policy folder; it removes its
policy file when done.
    python3 tests/signin-e2e.py [browser binary]
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
POLICY_DIRS = ["/etc/opt/chrome_for_testing/policies/managed", "/etc/opt/chrome/policies/managed",
               "/etc/chromium/policies/managed"]
NAME = "zz-haint-signin-e2e.json"
SITE = "login.school.test"
allowed = ["localhost"]


def sudo(args, data=None):
    cmd = args if os.geteuid() == 0 else ["sudo", "-n", *args]
    subprocess.run(cmd, input=data, check=True, capture_output=True)


def write_policy():
    pol = json.dumps({"URLBlocklist": ["*"], "URLAllowlist": allowed}).encode()
    for d in POLICY_DIRS:
        sudo(["mkdir", "-p", d])
        sudo(["sh", "-c", f"cat > {d}/.{NAME}.tmp && mv {d}/.{NAME}.tmp {d}/{NAME}"], pol)


def remove_policy():
    for d in POLICY_DIRS:
        try:
            sudo(["rm", "-f", f"{d}/{NAME}"])
        except subprocess.CalledProcessError:
            pass


class Panel(BaseHTTPRequestHandler):
    """The panel service's answers the add-on needs."""
    def log_message(self, *a):
        pass

    def send(self, obj):
        data = json.dumps(obj).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path.startswith("/api/signin"):
            return self.send({"sites": [s for s in allowed if s != "localhost"], "locked": True, "wait": 0})
        if self.path.startswith("/api/look"):
            return self.send({"look": "color", "focus": False})
        return self.send({})

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
        if self.path == "/api/signin/allow":
            if body.get("password") != "right":
                return self.send({"ok": False, "error": "That's not the keyholder's password."})
            allowed.append(body.get("host"))
            write_policy()
            return self.send({"ok": True, "host": body.get("host")})
        return self.send({"ok": True})


class Sites(BaseHTTPRequestHandler):
    """Google's sign-in (a link to the organization's page) and the organization's page."""
    def log_message(self, *a):
        pass

    def do_GET(self):
        host = (self.headers.get("Host") or "").split(":")[0]
        if host == SITE:
            body = "<title>School sign-in</title><p id=idp>SCHOOL SIGN-IN PAGE</p>"
        else:
            body = (f"<title>Sign in</title><a id=go href='http://{SITE}:{self.server.server_port}"
                    f"/idp/SSO?SAMLRequest=abc&RelayState=xyz'>Next</a>")
        data = body.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def serve(handler):
    srv = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def main():
    browser = sys.argv[1] if len(sys.argv) > 1 else None
    panel, sites = serve(Panel), serve(Sites)
    work = Path(tempfile.mkdtemp())
    ext = work / "ext"
    shutil.copytree(ROOT / "assets/paper-ext", ext)
    for f in list(ext.glob("*.js")) + list(ext.glob("*.json")):
        f.write_text(f.read_text().replace("@@PORT@@", str(panel.server_port)))
    fail = 0

    def check(what, ok, detail=""):
        nonlocal fail
        print(("ok    " if ok else "FAIL  ") + what + ("" if ok else f" ({detail})"), flush=True)
        fail |= not ok

    write_policy()
    try:
        with sync_playwright() as p:
            # (Playwright's own browser: its full build, which runs add-ons headless.)
            how = {"executable_path": browser} if browser else {"channel": "chromium"}
            ctx = p.chromium.launch_persistent_context(
                str(work / "prof"), headless=True, **how,
                args=[f"--disable-extensions-except={ext}", f"--load-extension={ext}", "--no-sandbox",
                      f"--host-resolver-rules=MAP {SITE} 127.0.0.1"])
            page = ctx.pages[0] if ctx.pages else ctx.new_page()
            seen = []
            page.on("framenavigated", lambda f: f == page.main_frame and seen.append(f.url))
            time.sleep(2)                       # the add-on's background part starts
            page.goto(f"http://localhost:{sites.server_port}/start")
            page.click("#go")
            page.wait_for_url("chrome-extension://*/signin.html*", timeout=15000)
            check("a refused school sign-in comes to the add-on's page", True)
            check("the page names the site", page.inner_text("#site") == SITE, page.inner_text("#site"))
            check("the button says what it allows", page.inner_text("#go") == f"Allow {SITE}", page.inner_text("#go"))
            page.fill("#password", "wrong")
            page.click("#go")
            page.wait_for_selector("#msg.err", timeout=5000)
            check("a wrong keyholder password is refused", "keyholder" in page.inner_text("#msg"), page.inner_text("#msg"))
            page.fill("#password", "right")
            mark = len(seen)
            page.click("#go")
            page.wait_for_selector("#msg.good", timeout=5000)
            check("the right one allows it", "allowed" in page.inner_text("#msg"), page.inner_text("#msg"))
            page.wait_for_selector("#idp", timeout=30000)
            check("then the sign-in opens (the browser has the change)", "SAMLRequest=abc" in page.url, page.url)
            check("straight there: no refusal flashes by while the browser catches up",
                  not any(u.startswith("chrome-error") for u in seen[mark:]), " > ".join(u[:40] for u in seen[mark:]))
            ctx.close()
    except Exception as e:   # noqa: BLE001
        where = ""
        try:
            where = f"; at {page.url[:90]}: {page.inner_text('body')[:300]!r}"
        except Exception:   # noqa: BLE001
            pass
        check("the sign-in flow", False, f"{e.__class__.__name__}: {str(e).splitlines()[0]}{where}")
    finally:
        remove_policy()
        shutil.rmtree(work, ignore_errors=True)
    sys.exit(fail)


if __name__ == "__main__":
    main()

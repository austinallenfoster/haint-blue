# Tests (tests/)

- `static.sh`: everything that runs without KVM (shellcheck, unit tests, the policy,
  `look-test.sh`, the package build). Run it before every push. CI's static job runs it.
- One test at a time: `python3 -I tests/<name>-test.py`; `bash tests/look-test.sh`;
  `bash tests/ui-watch.sh` (occasionally fails on timing; rerun it).
- `vm-test.sh fresh|migrate`: a full Haint Blue in QEMU (KVM, CI only); shots and logs go to
  the `ci-results` branch (`runs/<run id>/vm-<scenario>/`).
- `vm-test.sh`'s `check_addon_worker` (both scenarios, last): the look add-on's worker in Haint
  Blue's own browser and panel: a new session, a public document opened as from Docs, then the
  journal's worker lines (start note, pre-paint ids, the document under pre-doc); `addon-worker.log`.
- `iso-test.sh app|usb`: the installer, start to finish (KVM, CI only). `app` is a pretend
  Mac: Apple SMBIOS, no disk boot index (OVMF deletes start entries it can't match to
  QEMU's boot order), and firmware entries seeded with `virt-fw-vars` (`mac-nvram.py`).
- `addon-update-e2e.py [browser]`: the look add-on across an update, in a real browser
  under a real force-install policy (needs sudo for the policy folder; ~5 min). CI runs it
  in `look-real.yml`.
- `docs-open-test.py` (CI: `look-real.yml`; Xvfb, Playwright, ffmpeg): Docs' home page -> a
  document, Dark, focus on, on a stand-in Docs over local HTTPS (`--host-resolver-rules`; no Google),
  filmed: no /edit request, no white frame, the ghost and focus off reach /edit and stay; a new
  document through `/create` and Docs' history swap (AP); one focus setting across the home page's
  and a document's ghosts and the panel (AQ). Its
  document pages hold their body back (no body, nothing contentful: Blink holds the first frame, as
  on the 11"); with a body at once the ghost draws and the white never shows. 2.24 is the control.
  Locally the browser needs `--no-proxy-server` (in the test) to reach the stand-in.
- `home-look-test.py` (CI: `look-real.yml`; Xvfb, Playwright): Docs' home page in the hover test's "b"
  (QA, H-D) on a stand-in like Docs' own (fixed bar, grey band, sticky header, rows, pop-up): the same
  pixels as "a" (Paper, Dark; still, scrolled, hovered), small parts, the hover lines. Locally:
  `HAINT_CHROME=/usr/bin/google-chrome xvfb-run -a -s "-screen 0 1280x900x24" python3 tests/home-look-test.py OUT`.
- `addon-bg-test.js` (node): the add-on's real `bg.js` with a stand-in browser API: what it
  hands the page. `look-test.sh` fakes those replies, so a field `bg.js` drops passes it.
- `writer-lab.sh` (CI, Debian 13 container, sway headless): crashes Writer with another
  screen showing and checks its recovery window opens on Writer's screen and stays put.
  Its crash case runs locally too (sway and LibreOffice with libreoffice-gtk3 installed).
- Unit tests built from real Mac data (registers, `efibootmgr -v`, timings) test Haint
  Blue's decisions, not Apple's firmware or Intel's hardware: Austin's Macs are the final
  check, so say which kind of test verified a change.
- A new bug gets a test that fails without the fix (check that it does) before it's
  called fixed.
- `vm-test.sh` and `iso-test.sh` run with `pipefail`: `vm "cmd" | grep -q …` fails whenever
  `cmd` exits non-zero, even if grep matches. For a command expected to fail (a refusal),
  read its output first (`out=$(vm "cmd" 2>&1)`), then grep that (1.76's first run).
- Every `vm` command that waits on an app gets a time limit (`timeout N` on the machine's
  side): ssh keeps a stalled command alive forever (1.81.2's first run hung for an hour on
  typing into Writer). When it can stall, print each step and keep a picture on failure.
- In this workspace, `/usr/bin/python3` (3.13) can't load GTK (python3-gi is built for 3.12):
  run GTK windows (the panel, Writer's ghost and tabs) with `/usr/bin/python3.12` locally.
  Sway runs headless here (no keyboard): test focus through sway's own events, not GTK's.
- Real clicks under headless sway: a pointer exists only once a device does. `wlrctl pointer
  move 1 1` with an LD_PRELOAD library whose destructor `pause()`s keeps a virtual pointer
  alive; then `swaymsg seat seat0 cursor set X Y`, `cursor press button1`, `cursor release
  button1` (the Writer lab's ghost case; QA's method). Pictures with `grim`.
- Typing through a held-open virtual keyboard (`wlrctl keyboard` with the pause() library) still
  reached no GTK window in headless sway here (1.81.13, sway 1.9): check focus through sway.
- The Writer lab's sway needs a bar that takes the top 22 px (sway.conf puts Writer's tab bar
  at y 22): no tray, a status command that keeps running; the lab checks it. Until 1.81.7 a
  malformed bar block made swaynag's banner do that by chance.
- A test-only change can be run on `writer-dev` (only the Writer lab runs there) and landed
  on `test/next` with `[skip ci]` in the commit message, when the product didn't change.

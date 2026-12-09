# Status

Updated 2026-12-09. Short and current: what's released, verified, open, waiting. A new
session starts here (with `CLAUDE.md`, and `docs/ARCHITECTURE.md` for structural work); the
history behind every line is in `git log`.

**Before finishing any task, update this file:**
- [ ] Versions: what's on `test/next` and `main`, and whether CI is green.
- [ ] Verified: what's now known to work, and how (Austin's Macs, CI, or a local test).
- [ ] Open: new blockers or gotchas (lasting lessons go in the right `CLAUDE.md` instead).
- [ ] Next: the next 1–3 concrete steps, at the top of "Open".
- [ ] Remove what's done or no longer true.

## Versions

- `main`: **1.66** (official, on R2 `latest/`). Customers update from 1.7.
- `test/next`: **1.81.16** (test release out; NOT green: look-real, both installers and the
  fresh VM pass; the migrate VM failed twice, attempt 1 and its rerun, on the Writer pipe stall
  of item 4 (run 48376231917). 1.81.13–1.81.15's migrate VMs passed; whether 1.81.16 made
  the stall likelier is unknown: it changed nothing in Writer). Docs' writing area
  could stay unfiltered in 1.81.15 (an element empty while Docs loaded was taken for a
  wrapper and the mark kept; look-real caught it): wrappers are checked again each time.
  Layout snapshots in reports. Add-on 2.13.
  - 1.81.15 (test release, superseded; look-real failed on the above): QA's review of
    1.81.13–1.81.14: `#docs-chrome` lifted above the page (Austin once had a dead toolbar
    right of the zoom list), pop-ups in Docs' empty wrappers stay put, never Word's frame
    handling on Docs, Docs' home on one filter, the focus desk in the look's colours, report
    log scrubbing (counts kept, quoted names, line prefixes), the ghost starts without its
    lock, the keyholder's probe (temporary), the VM test's stall branch.
  - 1.81.14 (green; confirmed on the 11"): Docs takes the look in parts (report #1).
  - 1.81.1–1.81.13: the 2.0 batch (all green): Writer saved and closed before every
    shutdown; the panel closes on a click away; the keyholder's terminal follows across
    apps; a brightness meter; Writer's ghost (bottom right, its own card like Docs'); two
    looks, Paper and Dark (Color gone), Dark around the apps and on the start and shut-down
    screens (patched sway: `startup_cover picture`); the lid sleeps within 5 s of a wake;
    no AI in Docs and Word; "Report a problem".
- Versions stay 1.81.x until 2.0. Austin wants everything released together as 2.0 after
  his Mac checks and QA; he decides when `main` gets it.

## Verified

- Austin's 11" (2015 Air, MacBookAir7,1), 2026-12-09: 1.81.14 fixed report #1 (Docs half
  drawn after focus off with the tabs panel open) and the scroll freeze after focus off.
  Not fixed: hover highlights lag on Docs' home page. Once, on the first Docs page after
  updating to 1.81.14, the toolbar right of the zoom list took no clicks (⌘R cleared it,
  never back). 1.81.13: a report reached the reports repo in 2 s. 1.81.11: "the dark mode
  works with the haint blue colors. Looks very nice." 1.81.8–1.81.9: Writer follows the
  look live. 1.81.2: Writer saved before Restart and Shut down ("all worked").
- Austin's 2017 13" Air (1.74–1.77): starts in about 3 s; focus mode clicks and scrolling;
  Word opens from the ghost menu and after a long-press power-off; Writer opens.
- CI (every push to `test/next`): static checks, both VMs (fresh install, and an update
  from the 1.4 script), both installer routes (Mac app, USB), real Docs and Word signed out
  (`look-real.py`, `look-tabs.py` on Austin's test document:
  https://docs.google.com/document/d/1-Dj6nBYTn94UlgpoX1nPRrCkaLAhZtQwAr_mo9puHsk/edit),
  the add-on across an update (`addon-update-e2e.py`), the Writer lab (Debian 13 sway +
  LibreOffice 26.8). Locally for 1.81.16: `look-test.sh` (35 ok; its parts cases fail on
  1.81.14's and 1.81.15's add-ons), `addon-bg-test.js`, `report-test.py`.
- What CI can't see: signed-in Docs (toolbar row, Gemini, tabs as the owner sees them), the
  Macs' GPU drawing, real hardware (lid, backlight, firmware). Those wait for Austin.

## Open, in this order

1. **Next: Austin on 1.81.16 (out) on the 11", and the migrate VM's clipboard stall
   (item 4) to get CI green** (push 1.81.17 with the fix). Docs checks don't wait for the
   stall (it's in Writer's test path). Ask Austin for these, signed in (QA's list):
   - Docs after focus off, tabs panel open and closed: the whole toolbar clicks (right of the
     zoom list too); report #1's steps; Paper and Dark.
   - Docs' pop-ups: right-click menu, a link's bubble, a chip card's copy and its snackbar
     (bottom left), Tools > Word count, Help > Search the menus, the cloud bubble.
   - The account card and Share in Dark (dark or bright?); Docs' home page: scroll the list,
     a document's ⋮ menu; Dark focus mode while a document loads (a light flash?).
   - Writer: ghost → Switch to Docs → ⌘Tab back → type without clicking.
   - A Word document named "Copilot test" (does its title show? the no-AI catch-all).
   If anything in Docs is dead: as keeper, `sudo touch /var/lib/carrel/look-probe`,
   Alt+click it, photo the label, `sudo rm /var/lib/carrel/look-probe`; or press Report: the
   report carries Docs' layout snapshots (`covered` says the toolbar was covered).
2. **Then QA on 1.81.15–1.81.16** (Austin relays it), then Austin's okay to merge 2.0 to
   `main` (full CI green on that commit first). Before 2.0: take the probe out once the
   toolbar is confirmed (or say why it stays).
3. **Hover highlights lag on Docs' home page** (Word's are fine; still on 1.81.14). Docs' home
   is on one filter again since 1.81.15. Likely the look's filter itself over a page of
   thumbnails. Not started: tell Austin the plan first (a lighter look on Docs' home page?).
4. **Watch:** Docs' Gemini requests blocked from docs.google.com (`noai-rules.json`; the list
   blocks them for Drive only): any Docs error banners? The first-run tour not yet seen on a
   Mac by someone new. Stale Chromium `SingletonLock` after a long-press power-off not ruled
   out. CI: Ubuntu mirror stalls (bounded in `tests/ci-apt.sh`). Typing into Writer through
   its pipe in the VM test stalls now and then: 1.81.2 and 1.81.12 (Docs' screen showing),
   1.81.16's migrate VM (on Writer's screen): the second `loadComponentFromURL` never
   returns, not even 30 s later. Its stacks (`ci-results`, runs/48376231917/vm-migrate/
   writer-typing-stacks.txt, both attempts): the UNO thread running `loadComponentFromURL`
   sits in a nested `g_main_loop_run` inside `TransferableDataHelper::CreateFromClipboard`
   (from `SfxDispatcher::QueryState` ← `SfxBaseController::attachFrame`): attaching the new
   document's frame reads the clipboard for Paste's state, and on Wayland (gtk3) that read
   waits for the clipboard's owner, which never answers; it holds GLib's main context, so the
   main thread waits in `g_cond_wait`. **Next after 1.81.16's Mac checks:** find who owns the
   clipboard in the VM (the VM test copying in Docs? Chromium in the background?) and whether
   a Mac can hang the same way when Writer opens a document with an unanswering clipboard
   owner (never seen on a Mac yet); then fix the test or the product, and get CI green.
5. **Known, not done:** Plymouth's theme (gmux Macs only) stays on Paper; pictures inside a
   document show as negatives in Dark; Austin's idea, not started: an optional screenshot in
   reports (preview, off by default; the Worker would store it in the reports repo, which
   needs the token's Contents: write).

## Reports (live)

The Worker at `https://haint-blue-reports.foster-austin.workers.dev` has `REPO`,
`GITHUB_TOKEN` and the `LIMITS` KV binding (namespace `haint-blue-reports`, Standard). Issues
land in `austinallenfoster/haint-blue-reports`; #1 (report #1) is fixed and closed. Tell
Austin what a reported bug is before working on it; close an issue only once its fix is
confirmed. A scheduled task ("Haint Blue reports summary", every other day at 7:03 Central)
sends him new reports read-only. GitHub emails him about them only if "Include your own
updates" is on (the issues are opened with his token).

## Waiting on Austin

- Website: say that school or work accounts which sign in on their organization's own page
  aren't supported (separate repo; not started).

## Later (not now)

- **Waking on lid open** (Austin, 2026-12-09: click to wake is fine for now). A click or
  key wakes it (s2idle; `/proc/acpi/wakeup`'s XHC1 and LID0 enabled). Opening the lid
  can't, in s2idle, on the 11" (kernel 6.12.118): with `/sys/power/pm_debug_messages` on, a
  17 s sleep with the lid opened partway through logged a single SCI wake (IRQ 9, "ACPI non-EC GPE wakeup": the
  click's USB PME, gpe6D). The EC's GPE (0x4e) is armed for wake in s2idle (ec.c
  `acpi_ec_set_gpe_wake_mask`, `ec_no_wakeup` off by default), and any SCI while asleep
  logs "Triggering wakeup from IRQ 9" then "ACPI EC GPE status set" or "Rearming ACPI SCI
  for wakeup" (sleep.c `acpi_s2idle_wake`, 6.12): none. So Apple's controller sends no lid
  event while the Mac is in s2idle; nothing on our side can catch it. The way left is deep
  sleep (S3, what macOS uses). 1.1 chose s2idle on reports that MacBooks wake from S3 only
  with the power button (`grub.d/carrel.cfg`); reports on 2013–2015 Airs (Launchpad
  1483054, 1559882) have the lid waking them from S3, but resuming at once after a close
  unless XHC1 wake is off (then no click or key wake). Untested: whether the 11" wakes on
  lid open from S3 (`echo deep > /sys/power/mem_sleep`, until the next restart; then with
  `echo XHC1 > /proc/acpi/wakeup`) and resumes cleanly (screen, brightness, trackpad, Wi-Fi).

- **CI speed-ups** (QA, measured on run 47700101035: push to results ~20 min; the long pole is
  `iso-test usb`, 13.5 min, mostly fixed sleeps). When Austin says go: end each wait as soon
  as the screen shows what it waits for, keeping each current maximum as the deadline; change
  no check, film, screenshot or pass/fail rule. (1) iso-test first start: a test-only
  journald drop-in (`/etc/systemd/journald.conf.d/90-ci.conf`, `SyncIntervalSec=5s`, written
  with `debugfs -w` before firstboot; say so in the report); replace `sleep 70` + `sleep 80`
  with a poll for the top bar (the #1C1B19 row), deadline 150 s, keep 5-first-start.png, then
  hold at least 60 s and past any delayed first-start service, then ~15 s. (2) Boot-menu
  start: `sleep 90` before 8-started-from-menu -> the same poll, deadline 90 s. (3) Installer
  start: poll for the erase question instead of `sleep 25/8/92`, deadline 125 s. (4) vm-test:
  the same for fixed sleeps that wait on something checkable. Report per-job times
  before/after from three runs.

- 2017: the backlight unit blocks about 1.1 s reading `actual_brightness` during the
  modeset (skip the read when there's no splash and the curtain is set).
- QA's plan for other Mac models (support tiers, per-model sign-off): plan only.
- Renaming the `carrel` command.
- `nomodeset` on both installer routes or neither (USB only now): open question for QA.
- Austin can delete the leftover branches `test/installer` and `hold/addon-2.3` on GitHub. `look-dev` and `writer-dev` are scratch branches for test-only runs (see `tests/CLAUDE.md`).

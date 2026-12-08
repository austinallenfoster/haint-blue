# Status

Updated 2026-12-07. Short and current: what's released, verified, open, waiting.

**Before finishing any task, update this file:**
- [ ] Versions: what's on `test/next` and `main`, and whether CI is green.
- [ ] Verified: what's now known to work, and how (Austin's Macs, CI, or a local test).
- [ ] Open: new blockers or gotchas (lasting lessons go in the right `CLAUDE.md` instead).
- [ ] Next: the next 1–3 concrete steps, at the top of "Open".
- [ ] Remove what's done or no longer true.

## Versions

- `main`: **1.66** (official, on R2 `latest/`).
- `test/next`: **1.81.2** (CI pending; test release out about 10 min after the push, still
  being tested until green): Shut down, Restart and the update's Restart now save Writer and
  close LibreOffice first (QA on 1.81.1: they stopped it like a crash); the panel says
  "Saving Writer, then …" when Writer is an app. `python3-uno` is a new dependency.
  1.81.1 (CI green, test release): no lock questions after a power cut. 1.81: Writer's
  recovery window on Writer's screen; add-on **2.5**. Versions are 1.81.x until 2.0.

## Verified

- On the 2017 13" Air (1.74): starts in about 3 s, no long Apple logo (stale "Mac OS X"
  start entries removed). Startup splash, backlight and installer screen good since
  1.64–1.66.
- On both Airs (1.74, once the new add-on runs): focus mode clicks land where clicked,
  scrolling works; the ghost's menu (Home in Docs and Word, switching between them, focus
  off) works.
- On both Airs (1.77): Word opens from the ghost menu and after a long-press power-off; the
  first start after the update ran add-on 2.3 (no click offset); the tour didn't come back.
  Writer opens on the 2017.
- In CI (1.80, `look-real`): on real Google Docs the first-run tour shows once, three cards,
  and goes; the add-on update test (from main's add-on, Playwright's Chromium) passes all
  cases: the first start after the upgrade runs only the new add-on, with no reload.
- In CI (1.80): both VMs and both installer routes pass; the Writer lab passes (1.79).
- In CI (1.77): both VMs install add-on 2.3 for Docs and Word.
- In CI (1.76): in both VMs (fresh, and updated from the 1.4 script), Writer opens on its
  own screen from the ghost menu's switch (the panel's `/api/switch`), and `carrel-app`
  started outside the session refuses.
- In CI (1.74): the pretend-Mac install removes the seeded "Mac OS X" entries (0080, 0081),
  sets the startup disk and mutes the chime; the first start keeps it that way.
- On the 11" (1.81.1): a Writer crash with Docs showing: nothing flashed, the recovery window
  waited on Writer's screen (sway's rule caught it: no "off Writer" log line). A power cut
  brought no lock question.
- Locally (sway 1.9 headless, LibreOffice 24.2, 1.81.2's scripts): typed into a named and an
  untitled document, `carrel-writer-close` saved both (the untitled one as "Untitled <date>
  <time>.docx" in Writing) and LibreOffice exited on its own (status 0) in 0.6 s; no recovery
  window at the next start; the control (SIGTERM alone) brings it. LibreOffice's pipe is a
  file in /tmp, reachable from outside Writer's network space (`unshare --net`).
- In CI (1.81.1): Writer lab: with empty lock files, the document opens, editable, no
  question; `UseDocumentOOoLockFile` reads back false. `look-real`: QA's control (an update
  5 s after a start switches in) and the mid-session case. Main CI: both VMs, both installers.
- Locally (sway 1.9 headless, LibreOffice 24.2): with empty lock files (a power cut), 1.81's
  Writer stops on LibreOffice's "another instance" question (`soffice` window) and never opens
  the document; 1.81.1's opens it, editable, no question (the Writer lab's new case).
- Locally, `addon-update-e2e.py`: all cases pass, with case 2's profile started once first
  and QA's control (an update 5 s after a start switches in, reloads once).
- In CI (1.81): Writer lab (Debian 13, sway headless): after a crash with another screen
  showing, the recovery window (`soffice`) opens on Writer's screen and stays, and the other
  screen keeps showing. `look-real`: the mid-session update case passes (no reload); the tour
  shows once on real Docs. Main CI: both VMs, both installer routes.
- Locally (sway 1.9 headless, LibreOffice 24.2 with gtk3): after a crash, LibreOffice's
  recovery window is app id `soffice`, floating, on whatever screen shows; with 1.81's rule
  it opens on Writer's screen and stays (16 samples, same window); the lab's crash case fails
  with the old rule. In 1.80 the window flickered on Austin's 11" (real hardware).
- Locally, `addon-update-e2e.py` on 2.5: all five cases pass; the new one (an update 3 s after
  opening another document mid-session) fails with 2.4's `bg.js` (reloaded), as QA found.
- Locally, in a real browser (Chrome for Testing 153, headless) under a real force-install
  policy (`tests/addon-update-e2e.py`): the cause of item 2, and its
  fixes. All three cases pass; each fails without its fix.

## Open, in this order

1. **Next:** 1.81.2's CI, second run. The first: Writer lab green; the migrate VM passed
   `check_writer_saved_at_restart` (typed into a named and an untitled document, the panel's
   Restart through logind: both saved, no recovery pending); the fresh VM hung for an hour on
   that check's first step (typing into Writer through its pipe, before any restart),
   cancelled at Austin's request. The step is now bounded, prints each stage, and keeps a
   picture, Writer's windows and log if it stalls. If it stalls on a fresh install, the
   shutdown close may too (capped at 15 s; recovery catches it): find out why first.
   Then: the Writer lab's save-before-shutdown case, and the VMs'
   `check_writer_saved_at_restart` (the panel's Restart through logind: the only real test of
   the delay lock; nothing here runs systemd). Then Austin on the 11" (testing step): type a
   sentence in Writer without saving, Restart from the panel: after the restart the sentence
   is in the document and no recovery window comes up; the same with Shut down, and with an
   untitled document (it lands in Writing as "Untitled <date> <time>"). Then QA on 1.81.2.
   Note: logind reads InhibitDelayMaxSec=20s at its next start; until the first restart
   after updating, the default 5 s applies (the close takes about a second).
2. **The first-run tour once in total**: the panel keeps the mark (`/api/tour`, `tour` in
   `/api/look`); 2.3 never showed it (`bg.js` dropped `tour`), fixed in 2.4; on real Docs in
   `look-real` since 1.80; `tests/addon-bg-test.js` now checks the replies offline. Not yet
   seen on a Mac by someone new (Austin has seen it).
3. **Hover highlights lag on Docs' home page** (Word's are fine). Waiting on Austin: does it
   go away with the panel's look set to Color? If so, it's the paper look's full-page
   filter on a page of thumbnails; give Docs' home page a lighter look.
- Not yet ruled out: stale profile locks after a long-press power-off (Chromium's
  `SingletonLock`). LibreOffice takes over its own well-formed leftover locks, not empty
  ones (what a power cut leaves): handled in 1.81.1.
- Austin's two Macs only (1.80 → 1.81, QA note): if add-on 2.5 arrived mid-session with every
  app page under a minute old, 2.4 switched itself and 2.5 reloaded nothing: the page kept
  2.4's script until the next restart. Customers come from 1.7; nothing to change.

## Waiting on Austin

- The Color-look test for item 4.
- Website: say that school or work accounts which sign in on their organization's own page
  aren't supported (separate repo; not started).

## Later (not now)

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
- Dark mode. Renaming the `carrel` command.
- `nomodeset` on both installer routes or neither (USB only now): open question for QA.
- Austin can delete the leftover branches `test/installer` and `hold/addon-2.3` on GitHub.

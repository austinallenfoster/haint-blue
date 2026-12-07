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
- `test/next`: **1.80**, CI green, test release out: Writer keeps every LibreOffice window on
  its screen and clears lock files left by a crash; look add-on **2.4** (the tour's "new"
  reaches the page: 2.3's background part dropped it; a page still loading isn't reloaded for
  nothing after an add-on update). 1.78 and 1.79 superseded, never released.
  1.77 (CI green, test release): look add-on **2.3** (signed by CI with the
  `PAPER_EXT_KEY` secret; `pack-paper.sh` refuses a key that doesn't make the add-on's id),
  the Writer/Word fix, `carrel-addon-ready`. Don't offer 1.73 (its add-on didn't start).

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
- Locally, in a real browser (Chrome for Testing 153, headless) under a real force-install
  policy (`tests/addon-update-e2e.py`): the cause of item 2, and its
  fixes. All three cases pass; each fails without its fix.

## Open, in this order

1. **Next:** Austin updates both Airs to 1.80: Writer opens on the 11" (after "Recover
   Selected" on `test 1.docx`); the crash check (testing step): with a document open,
   `sudo -u writer pkill -9 soffice.bin`, switch to Docs at once, then back to Writer: the
   recovery window should be there. (GitHub Actions failed to start runs from about 13:25 to
   14:00 on 2026-12-07, GitHub's side; it recovered.)
2. **Writer never comes up on the 11" (1.77)**, after its earlier crash: LibreOffice was
   running (`soffice.bin … test 1.docx`) with no window. No lock file was left; killing it
   brought up LibreOffice's recovery window over the panel, not on Writer's screen: that
   window doesn't name itself `libreoffice-…`, so sway's assign rule missed it and it opened
   on whatever screen was showing (behind full-screen Docs, most likely), and LibreOffice
   waited for it, start after start. 1.79: `carrel-writer` moves any window of a
   `soffice.bin` process onto Writer's screen (a dialog floats, centred), checked on every
   window event; it also clears stale lock files when no LibreOffice runs.
   `tests/writer-start-test.py`. Waiting on Austin: he recovered `test 1.docx`; then, on
   1.79, Writer opens on both Airs. Not on real hardware yet; the recovery window's actual
   app id is still unknown (the log line "a LibreOffice window (…) opened off Writer's
   screen" will show it).
3. **The first start after an update runs the old add-on** (fixed in 1.77, confirmed on both Airs). Cause (verified locally):
   Chromium doesn't switch to a new add-on while the old one is in use, and an open app page
   always uses it; the update waits for the next start (so Austin saw it on the second
   restart, or after closing Word's window, which `carrel-app` reopens). A page also keeps
   the script it started with (`look.js`'s injected-twice check). Fix, part 1 (1.76):
   `carrel-addon-ready`, before each browser window opens, fetches a newer shipped add-on in
   a hidden browser on that profile (only after an update; about 3–5 s once, more if the
   panel is slow to start). It first acts when an update ships a newer add-on (2.3). Part 2
   (2.3, on hold): the add-on fetches a newer one at once and switches only within a minute
   of a start; otherwise at the next start, never under the writer. Both in 1.77: Austin
   checks that the first start after updating to 1.77 shows the new focus mode and ghost.
4. **The first-run tour once in total**, not once per app: the panel keeps the mark
   (`/api/tour`, `tour` in `/api/look`). 2.3 (1.77) never showed it at all: `bg.js` left
   `tour` out of its reply (`look-test.sh` fakes that reply, so only `look-real` caught it).
   Fixed in 2.4 (1.80); `look-real` on real Docs is the check.
5. **Hover highlights lag on Docs' home page** (Word's are fine). Waiting on Austin: does it
   go away with the panel's look set to Color? If so, it's the paper look's full-page
   filter on a page of thumbnails; give Docs' home page a lighter look.
- Not yet ruled out for item 1's cousin: stale profile locks after a long-press power-off
  (Chromium's `SingletonLock`, LibreOffice's). The 11"'s LibreOffice crash-recovery dialog
  after an update restart is expected (LibreOffice offers to recover unsaved work after
  it's killed).

## Waiting on Austin

- The Color-look test for item 4.
- Website: say that school or work accounts which sign in on their organization's own page
  aren't supported (separate repo; not started).

## Later (not now)

- 2017: the backlight unit blocks about 1.1 s reading `actual_brightness` during the
  modeset (skip the read when there's no splash and the curtain is set).
- QA's plan for other Mac models (support tiers, per-model sign-off): plan only.
- Dark mode. Renaming the `carrel` command.
- `nomodeset` on both installer routes or neither (USB only now): open question for QA.
- Austin can delete the leftover branches `test/installer` and `hold/addon-2.3` on GitHub.

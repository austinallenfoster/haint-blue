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
- `test/next`: **1.77**, CI green, test release out: look add-on **2.3** (signed by CI with
  the `PAPER_EXT_KEY` secret, added 2026-12-07; `pack-paper.sh` refuses a key that doesn't
  make the add-on's id), plus 1.76's Writer/Word fix and `carrel-addon-ready`. Don't offer
  1.73 (its add-on didn't start).

## Verified

- On the 2017 13" Air (1.74): starts in about 3 s, no long Apple logo (stale "Mac OS X"
  start entries removed). Startup splash, backlight and installer screen good since
  1.64–1.66.
- On both Airs (1.74, once the new add-on runs): focus mode clicks land where clicked,
  scrolling works; the ghost's menu (Home in Docs and Word, switching between them, focus
  off) works.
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

1. **Next:** at 13:26 on 2026-12-07 GitHub didn't start either workflow for 18ee553a
   ("startup failure"; a hand-started `look-real` run then sat queued; the repo is public, so
   not a minutes cap). Check that run (or `gh workflow run look-real.yml --ref test/next`),
   and that the next code push starts the main CI (that push changed its `paths-ignore`;
   a lone `look-real` failure clears it of blame, but if only CI fails at startup, put
   `paths-ignore` back on one line). Then confirm `look-real.yml` passes (its stand-in panel now says the tour is new; the
   update test gives `carrel-addon-ready` a `--no-sandbox` browser, as CI has no sandbox: its
   first 1.77 run failed on both, test-only). Austin tries 1.77's Word and Writer on both Airs (open each from the ghost
   menu; long-press power-off, start again, open each). Not yet on real hardware.
2. **The first start after an update runs the old add-on.** Cause (verified locally):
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
3. **The first-run tour once in total**, not once per app: the panel keeps the mark
   (`/api/tour`, `tour` in `/api/look`); the add-on side is in 2.3 (1.77).
   `look-test.sh` passes with it locally.
4. **Hover highlights lag on Docs' home page** (Word's are fine). Waiting on Austin: does it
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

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
- `test/next`: **1.76** (CI pending, second run): 1.75's Writer/Word fix (1.75's CI stopped at
  its first job: the add-on check counted the add-on folder's `CLAUDE.md`; fixed) and
  `carrel-addon-ready`. The first 1.76 run passed everything but one new VM check, which was
  the test's own bug (`pipefail`; see `tests/CLAUDE.md`): Writer opened from the ghost
  menu's switch in both VMs. Look add-on **2.2**. Don't offer 1.73 (its add-on didn't start) or
  1.75 (never released).
- `hold/addon-2.3` (no CI on this branch name): look add-on **2.3** (updates switch in at
  once, the tour once in total) as 1.77, waiting only for signing (see Open, item 2).

## Verified

- On the 2017 13" Air (1.74): starts in about 3 s, no long Apple logo (stale "Mac OS X"
  start entries removed). Startup splash, backlight and installer screen good since
  1.64–1.66.
- On both Airs (1.74, once the new add-on runs): focus mode clicks land where clicked,
  scrolling works; the ghost's menu (Home in Docs and Word, switching between them, focus
  off) works.
- In CI (1.76, first run): in both VMs (fresh, and updated from the 1.4 script), Writer
  opens on its own screen from the ghost menu's switch (the panel's `/api/switch`).
- In CI (1.74): the pretend-Mac install removes the seeded "Mac OS X" entries (0080, 0081),
  sets the startup disk and mutes the chime; the first start keeps it that way.
- Locally, in a real browser (Chrome for Testing 153, headless) under a real force-install
  policy (`tests/addon-update-e2e.py`, on `hold/addon-2.3`): the cause of item 2, and its
  fixes. All three cases pass; each fails without its fix.

## Open, in this order

1. **Next:** wait for 1.76's CI, then Austin tries Word and Writer on both Airs (open each
   from the ghost menu; long-press power-off, start again, open each).
2. **The first start after an update runs the old add-on.** Cause (verified locally):
   Chromium doesn't switch to a new add-on while the old one is in use, and an open app page
   always uses it; the update waits for the next start (so Austin saw it on the second
   restart, or after closing Word's window, which `carrel-app` reopens). A page also keeps
   the script it started with (`look.js`'s injected-twice check). Fix, part 1 (1.76):
   `carrel-addon-ready`, before each browser window opens, fetches a newer shipped add-on in
   a hidden browser on that profile (only after an update; about 3–5 s once, more if the
   panel is slow to start). It first acts when an update ships a newer add-on (2.3). Part 2
   (2.3, on hold): the add-on fetches a newer one at once and switches only within a minute
   of a start; otherwise at the next start, never under the writer. **Blocked on signing:**
   Austin adds the `PAPER_EXT_KEY` secret (or signs 2.3 himself and commits `paper.crx` and
   `paper-update.xml`). Then: rebase `hold/addon-2.3` onto `test/next` (it raises VERSION
   to 1.77), run `tests/addon-update-e2e.py` (sudo), push, and CI's `look-real` runs it too.
3. **The first-run tour once in total**, not once per app: the panel keeps the mark
   (`/api/tour`, `tour` in `/api/look`; in 1.76); the add-on side is in 2.3 (on hold).
   `look-test.sh` passes with it locally.
4. **Hover highlights lag on Docs' home page** (Word's are fine). Waiting on Austin: does it
   go away with the panel's look set to Color? If so, it's the paper look's full-page
   filter on a page of thumbnails; give Docs' home page a lighter look.
- Not yet ruled out for item 1's cousin: stale profile locks after a long-press power-off
  (Chromium's `SingletonLock`, LibreOffice's). The 11"'s LibreOffice crash-recovery dialog
  after an update restart is expected (LibreOffice offers to recover unsaved work after
  it's killed).

## Waiting on Austin

- The `PAPER_EXT_KEY` secret (Settings → Secrets and variables → Actions): blocks add-on 2.3.
- The Color-look test for item 4.
- Website: say that school or work accounts which sign in on their organization's own page
  aren't supported (separate repo; not started).

## Later (not now)

- 2017: the backlight unit blocks about 1.1 s reading `actual_brightness` during the
  modeset (skip the read when there's no splash and the curtain is set).
- QA's plan for other Mac models (support tiers, per-model sign-off): plan only.
- Dark mode. Renaming the `carrel` command.
- `nomodeset` on both installer routes or neither (USB only now): open question for QA.
- Austin can delete the leftover branch `test/installer` on GitHub (the proxy refused).

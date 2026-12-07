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
- `test/next`: **1.75** (the Writer/Word fix; CI pending). Look add-on **2.2**. Don't
  offer 1.73: its add-on's background script didn't parse.

## Verified

- On the 2017 13" Air (1.74): starts in about 3 s, no long Apple logo (stale "Mac OS X"
  start entries removed). Startup splash, backlight and installer screen good since
  1.64–1.66.
- On both Airs (1.74, once the new add-on runs): focus mode clicks land where clicked,
  scrolling works; the ghost's menu (Home in Docs and Word, switching between them, focus
  off) works.
- In CI (1.74): the pretend-Mac install removes the seeded "Mac OS X" entries (0080, 0081),
  sets the startup disk and mutes the chime; the first start keeps it that way.

## Open, in this order

1. **Word and Writer stop opening** (both Airs). Cause (from the code): the ghost menu's
   "Switch to…" ran `carrel-switch` from the panel service, outside the sway session; an
   app it had to start couldn't reach the screen but held the app's lock, so nothing could
   open it until a restart. **Fixed in 1.75, waiting for CI and Austin:** the panel asks
   sway to run the switch (`swaymsg exec`), and `carrel-app` refuses to start outside the
   session. The VM test now opens Writer through the panel's `/api/switch` and checks that
   an app started outside the session refuses. Not yet ruled out: stale profile locks after
   a long-press power-off (Chromium's `SingletonLock`, LibreOffice's); the 11" showed
   LibreOffice's crash-recovery dialog after an update restart (LibreOffice offering to
   recover unsaved work: expected after it's killed).
2. **The first start after an update runs the old add-on** (Austin saw 1.66's click offset
   and the old ghost until a second restart). Tested locally with Chrome for Testing and a
   local update server: Chromium keeps the old add-on for at least 90 s of a launch;
   `--extensions-update-frequency=15` doesn't change that; deleting the old copy leaves no
   add-on at all (no reinstall within 90 s). Next: from inside the add-on, at startup, ask
   the panel for the shipped version and, if newer, `chrome.runtime.requestUpdateCheck()`,
   then `chrome.runtime.reload()` on `onUpdateAvailable` and reload the app's tabs. Only
   helps from the update after it ships (1.66's add-on doesn't have it).
3. **The first-run tour once in total**, not once per app (its "seen" mark is in each
   browser profile's add-on storage; opening the ghost menu also marks it seen). Keep the
   mark machine-wide (the panel service).
4. **Hover highlights lag on Docs' home page** (Word's are fine). Waiting on Austin: does it
   go away with the panel's look set to Color? If so, it's the paper look's full-page
   filter on a page of thumbnails; give Docs' home page a lighter look.

## Waiting on Austin

- The Color-look test for item 4.
- Adding the `PAPER_EXT_KEY` secret (the add-on signing key) to the repo's Actions secrets.
- Website: say that school or work accounts which sign in on their organization's own page
  aren't supported (separate repo; not started).

## Later (not now)

- 2017: the backlight unit blocks about 1.1 s reading `actual_brightness` during the
  modeset (skip the read when there's no splash and the curtain is set).
- QA's plan for other Mac models (support tiers, per-model sign-off): plan only.
- Dark mode. Renaming the `carrel` command.
- `nomodeset` on both installer routes or neither (USB only now): open question for QA.
- Austin can delete the leftover branch `test/installer` on GitHub (the proxy refused).

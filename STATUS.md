# Status

Updated 2026-12-09 (1.81.21). Short and current: what's released, verified, open, waiting. A new
session starts here (with `CLAUDE.md`, and `docs/ARCHITECTURE.md` for structural work). Older
version notes, past checks and research: `docs/history.md`. Keep this file about 100 lines:
move what stops being current there.

**Before finishing any task, update this file:**
- [ ] Versions: what's on `test/next` and `main`, and whether CI is green.
- [ ] Verified: what's now known to work, and how (Austin's Macs, CI, or a local test).
- [ ] Open: new blockers or gotchas (lasting lessons go in the right `CLAUDE.md` instead).
- [ ] Next: the next 1–3 concrete steps, at the top of "Open".
- [ ] Remove what's done or no longer true.

## Versions

- `main`: **1.66** (official, on R2 `latest/`). Customers update from 1.7.
- `test/next`: **1.81.21** (add-on 2.17): QA on 1.81.20 after Austin's 11" (reports #9-#11 and
  his slo-mo). **Pushed, CI running** (see Open, 1). R: the look's colour from a page's first
  frame (bg.js registers `pre/<look>.css`, content-script CSS Chrome puts in before a page is
  built; the /edit page focus mode hops away from now takes the desk's colour: it was left
  white, very likely the frame Austin filmed). N: ⌘⌥E no longer dies when its apply starts the
  tint (gammastep inherited the toggle's lock). S: one screen change at a time (lock, the look
  read inside it). M: Docs' writing area no longer re-runs the wrapper pass on each of its
  changes. O: an unreadable look file logged once. P: the panel has sway run `carrel-paper
  apply` as it saves a look; carrel-watch back to every 2 s. Tests that fail on 1.81.20 and pass
  now (run here): `look-test.sh` busy-writing (51 layouts → ≤ 5), pre-home (#bbbbbb → #1f1f1f),
  pre-hop (/edit left white → desk); `addon-bg-test.js` registrations; `paper-lock-test.sh` (dead
  key 5.0 s → 0.4 s; background set twice → once); `panel-look-test.py` (5 log lines → 1; the
  screen follows each new look). New in CI: `tests/look-film.py` (Look on the real apps, docs
  job): films real Docs at 60 fps, Dark + focus, into a document's /edit from another document
  and from the sign-in page; add-on 2.16 filmed first as the control (reported only).
- 1.81.20 (add-on 2.16): green (Haint Blue CI 48458427535); passed QA's checks on the 11"
  (`docs/history.md`).
- Versions stay 1.81.x until 2.0. Austin wants everything released together as 2.0 after
  his Mac checks and QA; he decides when `main` gets it.

## Verified

Current facts only; each version's checks are in `docs/history.md`.
- Austin's 11" (2015 Air, MacBookAir7,1), 1.81.20: Dark from Docs' home page never light grey
  (reports #2, #3, #5, #8), held ⌘⌥E one flip, every app follows the look within a second,
  Writer's look and focus switches, no lag in Dark, Restart in Dark without a white flash.
  Seen, not yet fixed on a Mac: one white frame opening a document from Docs' home page (R,
  1.81.21); apps show their old look for a moment after a look change or a restart in Dark (J).
  Older: hover lag on Docs' home page (H, plan only).
- CI on every push to `test/next`: static, both VMs (fresh; update from 1.4), both installer
  routes, real Docs and Word signed out (`look-real.py`, `look-tabs.py` on Austin's test
  document, `look-film.py` from 1.81.21), the add-on across an update, the Writer lab
  (Debian 13 sway + LibreOffice 26.8).
- CI can't see: signed-in Docs (toolbar row, Gemini), the Macs' GPU, real hardware (lid,
  backlight, firmware). Those wait for Austin.

## Open, in this order

1. **Next: 1.81.21's CI** (Haint Blue CI, Look on the real apps; the Writer lab doesn't run:
   no Writer change). Read `look-film.log` on `look-results`: the control (2.16) line says
   whether CI's browser shows the flash at all; 1.81.21 must have no frame over 20% near white.
   If 1.81.21 shows white frames, that's the browser's own background between pages: find where
   Chromium paints it (source) before any browser-level change (QA). `update` job: QA's Q: if
   it flakes again, first have the page log whether look.js ran (a journal line through the
   panel), before changing more. Then Austin on the 11": the slo-mo again (Docs' home page →
   a document, Dark, focus on, and Paper); hold ⌘⌥E several times with the tint on and off
   (should never go dead); a look change from the panel moves the background at once; journal:
   one "The screen around the apps" line per change. Close reports #2, #3, #5, #8 (Austin
   confirmed on 1.81.20); #7 stays open (J).
2. **J (QA, its own version after 1.81.21): an app shows its old look for a moment** on switching
   to it after a look change, and the first time each app shows after a restart in Dark (report
   #7). Verified in sway 1.10.1's source: a hidden workspace's layers are disabled
   (desktop/transaction.c, arrange_output) and frame callbacks go only to enabled buffers on the
   output (desktop/output.c, `wlr_scene_output_for_each_buffer` → `send_frame_done_iterator`),
   so a hidden app can't draw its new look; its last buffer shows on the switch. Plan: a patch
   to Haint Blue's sway (`tools/sway/`): when a workspace is shown, its views that haven't
   committed since the look changed stay under a cover in the look's colour until each commits a
   new buffer (bounded, ~300 ms); after a start, the same until each app's first frame in the
   look. Film it (CI's sway job, then the 11"). Not mixed into 1.81.20 so a sway regression
   can't hide behind the Dark fix.
3. **Plans only (tell Austin first, don't build):** hover lag on Docs' home page: url() filters
   move pixels, so each hover redraws the whole filtered window; CSS colour functions
   (grayscale, contrast, invert, hue-rotate) don't. Paper/Dark on the home page alone could use
   them, losing Haint Blue links there. Control-click as right-click (report #6; a two-finger
   tap already works).
4. **Then QA on 1.81.21**, then Austin's okay to merge 2.0 to `main` (full CI green on that
   commit first). Before 2.0: take the probe out once the toolbar is confirmed.
5. **The Writer pipe stall: fixed in 1.81.17** (pipe calls on LibreOffice's main thread,
   `on_main`; migrate VM green since; `carrel-writer-close` stays on the pipe thread on purpose).
   If it returns: elsewhere (`docs/history.md`).
6. **Watch:** Docs error banners from the Gemini block (`noai-rules.json` blocks it from
   docs.google.com; Stevo's list only from Drive); the first-run tour, not yet seen by someone
   new; a stale Chromium `SingletonLock` after a long-press power-off; Ubuntu mirror stalls in
   CI (bounded in `tests/ci-apt.sh`).
7. **Known, not done:** Plymouth's theme (gmux Macs only) stays on Paper; pictures inside a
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

Details and research in `docs/history.md` ("Research").
- Waking on lid open: impossible in s2idle on the 11" (no lid event reaches Linux); the way
  left is S3 deep sleep, untested. Austin: click to wake is fine for now.
- CI speed-ups (QA's plan: poll instead of fixed sleeps; ~20 min to results now): when Austin
  says go.
- 2017: the backlight unit blocks ~1.1 s reading `actual_brightness` during the modeset.
- QA's plan for other Mac models: plan only. Renaming the `carrel` command. `nomodeset` on
  both installer routes or neither (open question for QA).
- Austin can delete the branches `test/installer` and `hold/addon-2.3`. `look-dev` and
  `writer-dev` are scratch branches for test-only runs (`tests/CLAUDE.md`).

# Status

Updated 2026-12-11 (1.81.29). Short and current: what's released, verified, open, waiting. A new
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
- `test/next`: **1.81.29** (add-on 2.25, **green**), QA on 1.81.27/28 and the 11" probe (Dec 11). **AD's cause:**
  /edit committed and never drew, focus mode's hop replaced it, and Chromium 156 (RenderDocument for
  every frame) gave the minimal editor's new view nothing of the page before to show, only the
  background colour carried down from Docs' home page: its root background before Dark's filter,
  white (source details: `assets/paper-ext/CLAUDE.md`). Fix: while focus mode is on, a session
  rule (bg.js) redirects a document's /edit request to the minimal editor before anything commits,
  so paint holding keeps the home page up until the document draws; tabs with the toolbar shown
  are left out, and look.js waits for that before going to /edit; `docsGo` stays as the fallback.
  Probe: two lines per page under 250 characters (AJ), its setup in try/catch (AK), canvas/img/
  iframe/video on top named "opaque" (AI), other filters unfiltered (AL); one probe page per open
  now (minimal), no edit line. ci.yml's results step is rerun-safe. Tests (each fails on 2.24, run
  here): `addon-bg-test.js` (the rules, the address = docsGo's, query and #heading kept, rm= links
  and other pages left alone, the toolbar's tab left out before the page's answer, focus off out
  before pages are told, failure takes it out, restored at a restart); `look-test.sh` `start-long`,
  `start-throw`, `start-canvas`, `start-other`; **`docs-open-test.py`: the 11"'s white reproduced
  on a stand-in Docs (Chrome for Testing 158, Xvfb, 60 fps): 2.24 home -> ~830 ms featureless white
  -> document; 2.25 home held until the document, no /edit request, landing address with #heading,
  the ghost and focus off reach /edit and stay** (CI: `look-real.yml`). `vm-test.sh` now checks the
  real image (Debian Chromium, policy add-on) for "docs redirect: on" and /edit never committing.
  Word's first-show white is J's (no change). **Green, every job, macapp included** (first macOS
  runner since Dec 10): Haint Blue CI 48889386695 and Look on the real apps 48889386919, both on
  8f5d248; released as a test release. Film in CI: 2.24 ~816 ms of white, 2.25 none. **Both VMs
  (Debian Chromium, the policy add-on, real Docs): `docs redirect: on`; `…/edit -> …/view?rm=minimal
  (start_page; server_redirect) pre: pre-doc`: /edit never committed;** one probe page per open.
- 1.81.28 (add-on 2.24): the probe's pre reading fixed. Haint Blue CI 48838083267 (0e002a1): green
  but macapp (no macOS runner in 3 runs since Dec 10; release skipped); Look on the real apps
  48838083244 green. Out as a test release; the 11" probe (QA's Dec 11 review) ran on it.
- Versions stay 1.81.x until 2.0. Austin wants everything released together as 2.0 after
  his Mac checks and QA; he decides when `main` gets it.

## Verified

Current facts only; each version's checks are in `docs/history.md`.
- Austin's 11" (2015 Air, MacBookAir7,1), 1.81.20: Dark from Docs' home page never light grey
  (reports #2, #3, #5, #8), held ⌘⌥E one flip, every app follows the look within a second,
  Writer's look and focus switches, no lag in Dark, Restart in Dark without a white flash.
  Seen, not yet checked on a Mac after its fix: one white frame opening a document from Docs'
  home page (R, 1.81.21); apps show their old look for a moment after a look change or a restart in Dark (J).
  Older: hover lag on Docs' home page (H, plan only).
- CI on every push to `test/next`: static, both VMs (fresh; update from 1.4), both installer
  routes, real Docs and Word signed out (`look-real.py`, `look-tabs.py` on Austin's test
  document, `look-film.py`: the look's first frames at 60 fps), the add-on across an update, the Writer lab
  (Debian 13 sway + LibreOffice 26.8).
- CI can't see: signed-in Docs (toolbar row, Gemini), the Macs' GPU, real hardware (lid,
  backlight, firmware). Those wait for Austin.

## Open, in this order

0. **R2 (free tier, 10 GB; no paid storage):** `tools/r2-prune.sh` after each upload keeps only this
   build, the newest final (1.66) and `latest/`. First real prune (1.81.26's release job): kept
   releases/v1.81.26/ and releases/v1.66/ (and latest/), deleted releases/v1.81.24/ (1.81.25 never
   released). An older .dmg says "This installer is out of date" (since the second 1.81.24 .dmg,
   8fd32d84: its own Mac app run 48625453995 never got a runner, but 1.81.26's CI macapp job ran
   that code green, screen `9-out-of-date`). `ops/r2-prune` reruns it (only with Austin's yes).
   Next time a shipped file changes, raise the version.
1. **Next: Austin on the 11" with 1.81.29 (QA's acceptance test; CI green, ready to test):**
   update, restart, Dark + focus on, slo-mo 3 opens from Docs' home page (expect the home page, then
   the desk/document, no white), and within 3 minutes of the restart send
   `sudo journalctl -b -u carrel-panel -o cat | grep 'look add-on'` plus the journal photo. Expect
   `docs redirect: on`, nav lines `…/edit?… -> …/view?…rm=minimal` (no /edit commit), and two probe
   lines per open (`minimal: … times`, `minimal: light: …`). Also: the ghost's Focus mode off in a
   document reaches /edit and stays; on again goes back.
   **Before that, from 1.81.24: Austin on the 11": the slo-mo again (Docs'
   home page → a document, Dark, focus on; and Paper): the margin stays the desk. Hold ⌘⌥E several
   times with the tint on and off (never dead); a look change from the panel moves the background
   at once; journal: one "The screen around the apps" line per change, and the add-on's "app pages
   open 10 s after the browser's start" line after each restart (Q). Reports #2, #3, #5, #8 closed
   (confirmed on 1.81.20); #7 open (J); #9-#11 are Austin's passes on 1.81.20 (open: his call).
2. **The white from another origin into a document (V): answered by 1.81.23's film, for QA.**
   (Dec 11: the colour is the old page's root background as Blink reports it, before the look's
   filter, copied view to view: `assets/paper-ext/CLAUDE.md`. A page-level fix for whole-filter pages
   would make that colour dark; still QA's call.)
   A real mouse click on a link in the sign-in page: no white (paint holding works with user
   activation; the film's script navigation has none, so its 20 white frames are the film's, not a
   writer's click). The sign-in page's html/body set to #1f1f1f first: no white, the run turns
   #1f1f1f: the browser carries the old page's background colour over. The browser's dark mode:
   no white, a lighter grey run. Real-life case left: navigations with no user activation (Google's
   redirects after signing in). A page-level fix would give whole-filter pages in Dark a dark
   background colour without changing what shows (html's colour is filtered there: #1f1f1f shows
   #bdbdbd). QA decides; nothing built.
3. **Q (the update test):** if it fails again, read the add-on's notes it prints (does the page
   run look.js? does the add-on see it?) before changing more.
4. **J (QA, its own version after 1.81.22): an app shows its old look for a moment** on switching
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
5. **Plans only (tell Austin first, don't build):** hover lag on Docs' home page: url() filters
   move pixels, so each hover redraws the whole filtered window; CSS colour functions
   (grayscale, contrast, invert, hue-rotate) don't. Paper/Dark on the home page alone could use
   them, losing Haint Blue links there. Control-click as right-click (report #6; a two-finger
   tap already works).
6. **Cleanup version before 2.0 (QA's 5, not now):** take out the keyholder's probe; decide whether
   the worker's nav lines and look.js's start-of-page probe stay (inside the 3-min window only) or go;
   trim notes; no renames; keep the why-comments.
   **Then QA**, then Austin's okay to merge 2.0 to `main` (full CI green on that
   commit first). Before 2.0: take the probe out once the toolbar is confirmed.
7. **The Writer pipe stall: fixed in 1.81.17** (pipe calls on LibreOffice's main thread,
   `on_main`; migrate VM green since; `carrel-writer-close` stays on the pipe thread on purpose).
   If it returns: elsewhere (`docs/history.md`).
8. **Watch:** Docs error banners from the Gemini block (`noai-rules.json` blocks it from
   docs.google.com; Stevo's list only from Drive); the first-run tour, not yet seen by someone
   new; a stale Chromium `SingletonLock` after a long-press power-off; Ubuntu mirror stalls in
   CI (bounded in `tests/ci-apt.sh`).
9. **Known, not done:** Plymouth's theme (gmux Macs only) stays on Paper; pictures inside a
   document show as negatives in Dark; Austin's idea, not started: an optional screenshot in
   reports (preview, off by default; the Worker would store it in the reports repo, which
   needs the token's Contents: write).

## Reports (live)

The Worker at `https://haint-blue-reports.foster-austin.workers.dev` has `REPO`,
`GITHUB_TOKEN` and the `LIMITS` KV binding (namespace `haint-blue-reports`, Standard). Issues
land in `austinallenfoster/haint-blue-reports`; #1, #2, #3, #5, #8 are fixed and closed. Tell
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

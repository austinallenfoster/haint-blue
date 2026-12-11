# Status

Updated 2026-12-11 (1.81.28). Short and current: what's released, verified, open, waiting. A new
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
- `test/next`: **1.81.28** (add-on 2.24): 1.81.27 plus the probe's pre reading fixed. 1.81.27's VMs
  logged `pre none, html none` on pages the nav lines put under pre-doc: look.js (a manifest script)
  runs before Chrome adds the registered pre-paint CSS. Now it reads again as the parser builds the
  page (`; at <ms>: pre <file>, html <colour>`), until a pre file shows, the mark or a frame
  (`look-test.sh` start-late, fails on 2.23). Haint Blue CI 48838083267 (0e002a1): every job green
  but macapp: no macOS runner in 15 min (cancelled, no steps), as on 1.81.27, and again on the rerun;
  release skipped. The rerun's `results` job failed only on `git commit` with nothing new (the step
  isn't rerun-safe: make it `git diff --cached --quiet || commit`, with the next code change). Look on the real apps 48838083244 green. Out as a test release.
  **On the real image (both VMs, Paper, focus on): pre none at look.js's start, then pre paper-desk,
  html #e3e3e3 1-8 ms later, before the mark**: pre-doc is in on both pages. /edit left with no frame.
- 1.81.27 (add-on 2.23): Haint Blue CI 48833187520 green but macapp (cancelled: no macOS runner in
  15 min, no steps; release skipped); Look on the real apps 48833187341 green. Its preview went out.
  Both VMs (Paper, focus on, signed out): /edit left 150-170 ms in with no frame (`raf -`, paint
  holding), the minimal page marked before its first frame, Docs' content ~330-530 ms after that.
  QA on 1.81.26 (AD's leads 1-3 ruled out on the 11":
  pre-doc on both pages of the open, white still; it's the document page's own first paint).
  Diagnostics only: look.js's start-of-page probe on Docs' document pages (`probe tab N: edit|minimal:
  …` worker lines, inside the 3-min window): pre-paint file in at document_start (`--haint-pre`),
  html's colour, ms to first frame / mark / filter on body's parts / Docs' content, and the first
  frame where one of 5 points would show light in Dark, naming the element (marked? filtered?).
  Samples until Docs' content + 1.5 s (5 s cap), and on pagehide (the /edit page). AE: nav lines
  name other hosts as `host/...` (path detail only on docs/accounts/www.google.com). Tests:
  `look-test.sh` start-white/start-clean/start-late, `addon-bg-test.js` (each fails on 2.22, run here).
  CI: see "Next".
- 1.81.26 (add-on 2.22): **green**: Haint Blue CI 48722081953 and Look on the
  real apps 48722081864, both on 29e408c. Both VMs' `addon-worker.log`: onStartup fired; pre-paint
  registered pre-doc, pre-frame, pre-top; the start note; the document opened as from Docs commits
  /edit under pre-doc (start_page), then focus mode's hop 62–87 ms later to the minimal editor
  (link; client_redirect), also under pre-doc. No uncovered page on that path in CI.
  1.81.25 plus: the worker's navigation lines keep a navigation that a new one starts before it
  completed (focus mode's hop as /edit loads: 1.81.25's migrate VM lost the /edit line), and an
  error ends only its own navigation's line; `vm-test.sh`'s `writer_sway` uses the running sway's
  socket (1.81.25's fresh VM: the document window never opened, likely a dead sway's socket first in
  the list after its extra session restarts) and `check_addon_worker` fails if the window doesn't open.
- 1.81.25 (add-on 2.21), QA's AD on 1.81.24 (the 11": still the white flash Docs' home page →
  document, Dark, focus on; no start-pages line in any boot). Diagnostics, no flash fix yet: the
  worker reports its state as journal lines (`look add-on <v> worker: …`; `assets/paper-ext/CLAUDE.md`).
  Also: notes to the panel retry ~30 s, the start note runs even if onStartup never comes, a page
  that never answers no longer holds it. Tests: `addon-bg-test.js` (each new check fails on 2.20),
  `panel-look-test.py`, `vm-test.sh` `check_addon_worker` (QA's 3). Look on the real apps green
  (48718734032); Haint Blue CI (48718734055) all green but vm (fresh): its document window never
  opened (fixed in the test, 1.81.26). **On the real image (both VMs): onStartup fires; pre-paint
  registers pre-doc, pre-frame, pre-top; the start note comes; migrate: the document commits under
  pre-doc** (QA's lead 1 doesn't hold in CI's image, .79). Signed out, Docs' start page is a server
  redirect to Google's sign-in (pre-top). Before this, CI's VMs on 1.81.24 already logged the start
  note at every start: its absence is the 11"'s own.
- 1.81.24 (add-on 2.20), QA on 1.81.22: **green**: Haint Blue CI 48568417726
  and Look on the real apps 48568417784, both on 1271fe2. Film: from a document, no white and the
  margin at the desk (52) in all 420 frames (2.16's control: 52 → 250 → 31 → 36 → 52). T and U: one owner for html/body's colour on Docs' document pages (look.js's
  `paint`; focus mode's style reads `--haint-page`): the minimal editor stays the desk from its
  first frame (2.18: desk → white → desk), the hop back to /edit keeps the look in, and (found in
  the impact check) the ghost's hop from a drawn /edit page no longer takes the filters off Docs
  as it goes. 2.20 adds Docs' writing area in the desk with the look's style and the `-desk`
  pre-paint files (1.81.23's film: Docs' own grey, 49 frames, until focus mode's style came at the
  next check). `look-test.sh` `desk-*` (4 cases; each part fails without its fix, run here). W:
  `look-film.py`'s "from a document" now starts in the minimal editor (Playwright's `page.url`
  said /edit while the page was at /view?rm=minimal; now read from the page) and checks T's
  margin on film. X: noted in `assets/paper-ext/CLAUDE.md`, no change.
- 1.81.23 (add-on 2.19): Haint Blue CI green (48561132415, on 893f63c); Look on the real apps
  failed on its film: first a harness crash, then (48565491970, a28f91d) the new T margin check:
  52 → 36 → 52 (Docs' own grey), fixed in 1.81.24. Same run, V's experiments (Open, 2). My push
  of 1.81.24 cancelled a28f91d's Haint Blue CI (a test-only commit; 893f63c's run was green).
- 1.81.22 (add-on 2.18): 1.81.21 plus QA's Q: 10 s after a browser's start the
  add-on notes in the journal how many app pages are open and which run none of its script
  (`look add-on …: N app pages open 10 s after the browser's start; …`); the update test prints
  these notes when a case fails. **Green**, first try: Haint Blue CI 48478091460 and Look on the
  real apps 48478091390, both on 2c94d70. Film there: 2.16 83 and 24 white frames, 2.18 none from
  a Docs page into a document, 23 from the sign-in page (Open, 2); the update test passed.
- 1.81.21 (add-on 2.17), QA on 1.81.20: **green** (Haint Blue CI 48474213357 and Look on the
  real apps 48474213310, both on 423ea1e, first try). R: the look's colour from a page's first
  frame (`pre/<look>.css` registered by bg.js; the /edit page focus mode hops away from takes the
  desk's colour). N: ⌘⌥E no longer dies once its apply starts the tint. S: one screen change at
  a time. M: Docs' writing area no longer re-runs the wrapper pass on each change. O: an
  unreadable look file logged once. P: the panel has sway run `carrel-paper apply` as it saves a
  look; carrel-watch every 2 s. Each has a test that fails on 1.81.20 (run here): `look-test.sh`
  busy-writing (51 layouts → ≤ 5), pre-home (#bbbbbb → #1f1f1f), pre-hop (/edit white → desk);
  `addon-bg-test.js`; `paper-lock-test.sh` (dead key 5.0 s → 0.4 s; two background sets → one);
  `panel-look-test.py`. The film (`tests/look-film.py`, real Docs, 60 fps, CPU slowed 4x; run
  48475813183 on 537b20a): 2.16 showed 19 and 14 fully white frames (≈0.3 s, slowed), so CI
  sees the flash; 2.17 shows none from a Docs page into a document (QA's path), but still 19
  from Google's sign-in page (another origin) into a document. Same run: the update test failed
  once (the page a browser opened at its start ran no add-on script: QA's Q; passed on the push
  run, and here on Chrome 158: all 8 cases, 12 of 12 repeated starts; CI has 159).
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
1. **Next: the macapp job (3 runs without a macOS runner since Dec 10): rerun 48838083267's
   macapp when GitHub's macOS queue moves; green = 1.81.28 ready (the code it builds is 1.81.26's,
   green then). Austin can test the probe now: on the 11":** update, restart, within 3 minutes open a document
   from Docs' home page (Dark, focus on, signed in; film it), then send
   `sudo journalctl -b -u carrel-panel -o cat | grep 'look add-on'`. Read the `probe` lines (two per
   open: edit, then minimal): QA's verdict (a) the white comes after `mark` and before `parts`, the
   first light frame `marked` (fix: keep pre-doc until the look is painted), or (b) a named Docs
   element is light first, `unmarked` (fix: add it to the -desk/dark pre files). `pre none` on a
   document page would reopen lead 1. The sampling forces style each frame: timings may shift a little.
   **Before that, from 1.81.24: Austin on the 11": the slo-mo again (Docs'
   home page → a document, Dark, focus on; and Paper): the margin stays the desk. Hold ⌘⌥E several
   times with the tint on and off (never dead); a look change from the panel moves the background
   at once; journal: one "The screen around the apps" line per change, and the add-on's "app pages
   open 10 s after the browser's start" line after each restart (Q). Reports #2, #3, #5, #8 closed
   (confirmed on 1.81.20); #7 open (J); #9-#11 are Austin's passes on 1.81.20 (open: his call).
2. **The white from another origin into a document (V): answered by 1.81.23's film, for QA.**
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

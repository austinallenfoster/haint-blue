# Haint Blue history

What `STATUS.md` no longer carries, kept for when a detail matters: each version's notes and
every check that verified it, and the research behind "Later" items. Newest first; `git log`
has the rest. `STATUS.md` stays short and current; move lines here when they stop being.

## 1.81.37 (2026-12-15): QA's version B on reports #26/#27
- **1.81.37** (add-on 2.32; CI af0f879: all green but macapp, no runner (cancelled): Haint Blue 49673975073, Look 49673974818): QA's version B on 1.81.36's reports
  #26/#27: BQ menu snapshot names its element and stack, BL bubble row lifted (`data-haint-fmenu`), BJ idle whole
  pass only when something changed (no memoizing: a second cache would be a stale writer), BK html gate until
  b's first pass + unlooked boxes hidden (`fhide`), BG fills keep a box's own image and reset size/position,
  BH restack sees pointer-events:none and unseen pop-ups, BM logs only. Own commits; stand-in `/u/3/ /u/4/ /u/5/`.
  Only the 11" shows: BM on real Docs, whether BK is the 0.5 s flash, BJ's real idle triggers. macapp: no runner.

## 1.81.35 (2026-12-14): QA on 1.81.34, A5/BO

Docs' home page snapshot in up to 3 reports of its own (`<id>-snap<n>`, each moment whole); the report back
to 48 KB of journal; what matters never cut by snapTree's caps; "kept:" in the journal line; fallback whole N
in the hover lines; fineCss guarded (add-on 2.31). CI: Haint Blue 49213949516, Look 49213949588 (2367324).
11" (report #24): no snapshot kept: the panel cut every POST at 16,384 bytes (fixed in 1.81.36).

## 1.81.34 (2026-12-14): QA on 1.81.33, version A

- `test/next`: **1.81.34** (add-on 2.30, **green**): A1 (Docs' home page snapshot in "b": rest, hover,
  menu, by itself), BN (report draft saved before the panel closes), BI (a pass that throws puts marks
  back; error line), BM's split flip/bare lines. CI: Haint Blue 49189065367 (9b013e2), Look 49191750711
  (5915426, a test-only fix on top; update job green on its rerun, see Q). Not run on the 11": QA found
  first (A5) that the snapshot's rest was clipped inside the report's 48 KB, before Docs' list.

## 1.81.33 (2026-12-13): QA on 1.81.32

- `test/next`: **1.81.33** (add-on 2.29, **green**): QA on 1.81.32: item 1 (split lines), BE (rows
  tried whole; split boxes' hover/selected colours read live; ::before/::after filtered alone), BB
  (attribute changes), BF (subtree passes, idle 10 s fallback, BC). CI: Haint Blue 49157498137, Look 49157498103 (703dd06).
- QA on the 11" (#23, Paper + Dark): b event p50 48–72 ms (a 256–280); rows not split; subtree passes
  p50 0–3 ms; ⋮ click keeps the row dark. Open after it: BK, BL, BM, BJ, BG, BH (QA's block on 1.81.33).

## 1.81.32 (2026-12-13): QA on 1.81.31

- `test/next`: **1.81.32** (add-on 2.28, **green**): QA on 1.81.31: H-D (hover mode "b": Docs'
  home page's look in small parts), AZ (no ghost restarts without sway's rules), BA (report journal order).
  CI: Haint Blue 49143549440 (macapp rerun: no Intel Mac runner the first time), Look 49143549418, Writer lab 49143549233 (0eeeb30).
- QA on the 11" (#21 Paper, #22 Dark): "a" event p50 216–488 ms; "b" p50 16–88: H's cause confirmed.
  But on real Docs' home page rows didn't highlight, Dark's ⋮ click turned a row white, "45 bare",
  passes ~70 ms each: 1.81.33.

## 1.81.31 (2026-12-13): QA on 1.81.31 (Austin's 11", reports #17–20)

- 1.81.31 (add-on 2.27, green: Haint Blue 49123196693, Look 49123196709, f245cc2; Writer lab
  49125384466, a80d388): H (hover mode follows the file), AS, AU, AX, AY. QA: AS, AY, AU, AT pass on the
  11"; AX, AQ no report, taken as passed.
- H settled on the 11": Docs' home page p50 40–64 ms (p95 ≤ 96) in "off" and "none", 240–480 (p95 up
  to 544, rAF p95 167) in "a": our url() filter on html. Word's home page, same filter, stays smooth.
  Mechanism verified in Chromium's source (1.81.32): every url() filter moves pixels
  (FilterOperations::HasFilterThatMovesPixels: REFERENCE), so viz redraws the whole filtered pass for
  any change in it (SurfaceAggregator in_pixel_moving_filter_pass, DirectRenderer::ExpandDamageForPixelMovingFilters).

## 1.81.31 (2026-12-13), as STATUS.md had it (full text, before the Dec 13 trim)

### Versions

- `main`: **1.66** (official, on R2 `latest/`). Customers update from 1.7.
- `test/next`: **1.81.31** (add-on 2.27, **green**): Haint Blue CI 49123196693 (every job, macapp
  too) and Look on the real apps 49123196709 on f245cc2, released as a test release; Writer lab
  49125384466 green on a80d388 (run by hand on `writer-dev`, landed `[skip ci]`): f245cc2's own run
  49123196793 failed only the ghost's first-frames case, a test fault: it ended the ghost and filmed
  one started by hand, but carrel-writer now brings it back (AU) before the frame before was taken;
  the case now holds carrel-writer (SIGSTOP on python3's own process, not its sh/dbus-launch
  wrapper) and films its restart. QA's review of 1.81.30 and Austin's 11" run (Dec 13), one commit
  each:
  **H** (71b1757): the hover mode follows the file. The panel's stamp ends `/hover-<mode>` while
  the file sets it (`hoverSet`), so a change wakes bg.js's held ask; a home page in another mode
  reloads once into it (sessionStorage guard: not again into the same mode within 30 s); an "off"
  page still asks every 2 s for the mode only (QA's spec said nothing about this; without it a
  sleeping worker could miss the change); a tag "Hover test: <mode>" top left while the file sets
  it; one `hover <page> <mode>: page start | look …` line per page. **AS** (d427f70): a new
  document the writer has typed/clicked in before Docs' swap stays at /edit in focus style (no hop)
  until the setting changes; Docs types into its own same-origin frame, watched from the window's
  blur (no focusin reaches the top page: tested); a `create tab N: swap <ms> ms after start,
  hop|stayed (…)` worker line per new document. **AU** (2464170): carrel-writer restarts Writer's
  ghost if it exited, once per 10 s, logged. **AX** (c7be6f3): home page row off says "Documents open
  with menus". **AY** (b764aaa): docsGo ignores a second hop to the address it's already going to
  (10 s), counted once. **AT**: not done (only if Austin sees the ghost covering something with
  focus off).
  Tests run here: `look-test.sh` (all but the sign-in hop: proxy), `docs-open-test.py` 1-7 (7 and
  5's new lines fail on 2.26), `addon-bg-test.js`, `panel-look-test.py`, `writer-start-test.py`;
  each new case checked failing on the old code. Writer lab (CI): AU's restart filmed and checked.
- 1.81.30 (add-on 2.26): AP, AQ, H's switch. Green (Haint Blue CI 48933248447, Look on the real
  apps 48933248486, bce9c44; Writer lab 48935392377 on e690c02). Details: `docs/history.md`.
- 1.81.29 (add-on 2.25): AD's redirect. Green (Haint Blue CI 48889386695, Look on the real apps
  48889386919, 8f5d248). **AD fixed on the 11"** (QA, Dec 11: one navigation per open, `light:
  none`, no white seen). Details: `docs/history.md`.
- Versions stay 1.81.x until 2.0. Austin wants everything released together as 2.0 after
  his Mac checks and QA; he decides when `main` gets it.

### Verified

Current facts only; each version's checks are in `docs/history.md`.
- Austin's 11", 1.81.29 (QA, Dec 11): opening documents from Docs' home page in Dark with focus on,
  no white (AD fixed): each open one navigation (`…/edit -> …/view?…&rm=minimal (link;
  server_redirect) pre: pre-doc`), `light: none`; the ghost's toolbar and the panel's focus switch
  worked. Found there: AP and AQ (1.81.30).
- Austin's 11" (2015 Air, MacBookAir7,1), 1.81.20: Dark from Docs' home page never light grey
  (reports #2, #3, #5, #8), held ⌘⌥E one flip, every app follows the look within a second,
  Writer's look and focus switches, no lag in Dark, Restart in Dark without a white flash.
  Seen, not yet checked on a Mac after its fix: one white frame opening a document from Docs'
  home page (R, 1.81.21); apps show their old look for a moment after a look change or a restart in Dark (J).
  Older: hover lag on Docs' home page (H: measuring since 1.81.30; the first run measured "a" only,
  the page never changed mode: fixed in 1.81.31).
- CI on every push to `test/next`: static, both VMs (fresh; update from 1.4), both installer
  routes, real Docs and Word signed out (`look-real.py`, `look-tabs.py` on Austin's test
  document, `look-film.py`: the look's first frames at 60 fps), the add-on across an update, the Writer lab
  (Debian 13 sway + LibreOffice 26.8).
- CI can't see: signed-in Docs (toolbar row, Gemini), the Macs' GPU, real hardware (lid,
  backlight, firmware). Those wait for Austin.

### Open, in this order

0. **R2 (free tier, 10 GB; no paid storage):** `tools/r2-prune.sh` after each upload keeps only this
   build, the newest final (1.66) and `latest/`. First real prune (1.81.26's release job): kept
   releases/v1.81.26/ and releases/v1.66/ (and latest/), deleted releases/v1.81.24/ (1.81.25 never
   released). An older .dmg says "This installer is out of date" (since the second 1.81.24 .dmg,
   8fd32d84: its own Mac app run 48625453995 never got a runner, but 1.81.26's CI macapp job ran
   that code green, screen `9-out-of-date`). `ops/r2-prune` reruns it (only with Austin's yes).
   Next time a shipped file changes, raise the version.
1. **Next: QA's review of 1.81.31, and Austin on the 11"** (update from the panel, restart; QA's checks):
   1. Hover test (terminal, keyholder): `echo off | sudo tee /var/lib/carrel/hover-test`, then `none`,
      then `a`; no reload needed now: Docs' home page reloads itself within ~2 s and the tag at the top
      left says the mode (photo it with each run). Hover down the list at the same pace each time;
      then Word's home page. `sudo rm` the file after (the tag goes). Journal photo:
      `sudo journalctl -b -u carrel-panel -o cat | grep 'hover '`: each page's `page start` line names
      the mode it ran. QA's reading: off lags -> Docs/Chromium; off and none smooth, a lags -> the
      filter (then D); none lags, off smooth -> our other home-page CSS/script. Mode-a data so far (Dec
      13): Docs home p50 ~260-550 ms pointerover->paint, raf p95 up to 250 ms, little LoAF (paint/
      raster/compositing); Word home p50 40-72 ms, also `look html`: the filter alone doesn't explain H.
   2. A new document from Docs' home page with focus on: start typing at once; it should stay (menus
      hidden, no reload). Without typing: the minimal editor as before. Journal: `grep 'create tab'`.
   3. Focus on with a document open: one hop (`grep 'nav tab'`: no ERR_ABORTED before it).
   4. Docs' home page ghost, focus off: the row says "Documents open with menus".
   5. Still from 1.81.30's list: Dark + focus on/off new blank documents (no bright blocks); every
      ghost and the panel agree on focus.
   Not verified anywhere yet: Docs' templates (do they go through /create?). A docs.google.com page
   that turns into a document's address by history is replaced into one either way.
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
5. **Plans only (tell Austin first, don't build):** D (the same url() filter in parts on Docs' home
   page, the blue unchanged), on hold until H's readings. Control-click as right-click (report #6; a
   two-finger tap already works).
6. **Cleanup version before 2.0 (QA's 5, not now):** take out the keyholder's probe and H's
   hover-test switch with its lines (panel `hover_mode`, `HOVER_LINES`; look.js `startHover`,
   `leaveAlone`); decide whether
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

## 1.81.30 (2026-12-12), as STATUS.md had it

- `test/next`: **1.81.30** (add-on 2.26, **green**), QA on 1.81.29 and Austin's 11" test (reports
  #12, #13; Dec 11). Haint Blue CI 48933248447 (every job, macapp too) and Look on the real apps
  48933248486 on bce9c44, released as a test release; Writer lab 48935392377 green on e690c02 (a
  test-only fix after bce9c44's run 48933248380: its row case left focus off, so the next case's ghost
  was lifted, as it should be; run by hand, `[skip ci]` push). In CI, `docs-open-test.py` 1-6 all
  passed (control 2.24 shows the white). **AP:** a new blank document commits at `/document/u/N/create` and Docs swaps in
  `/d/ID/edit` by history: look.js read the address once (one filter on html: report #1's bright
  blocks; no focus mode). Now `/create` is a Docs document page from its start (parts, the desk,
  `pre-doc`), bg.js tells the page when Docs swaps the address, and docsGo takes it to the minimal
  editor with focus on (with focus off it is already right, no reload). **AQ (Austin's decision):
  one focus mode everywhere:** every ghost (Docs' home page, documents, Word, Writer) always shows
  and switches the panel's setting (POST /api/look); bg.js has the redirect follow before the page
  hears back, tells the other pages, and the freshest panel answer wins; no `haintToolbar`,
  `toolbarShown`, `excludedTabIds`; Writer's ghost writes the setting and carrel-writer (the one
  owner of Writer's bars) follows; removes AM and AO. **H:** the keyholder's
  `/var/lib/carrel/hover-test` (off/none/a) and `hover <docs|word> <mode>: …` journal lines.
  Tests run here: `addon-bg-test.js`, `look-test.sh` (create-*, one-*, hover-*, updated cases; all
  pass but the sign-in hop, which needs Google: this workspace's proxy blocks it, 2.25 the same),
  `docs-open-test.py` 1-6 (5 and 6 fail on 2.25), `panel-look-test.py`, the Writer ghost's POST
  against a stand-in panel. The Writer lab (`writer-lab.sh`) runs in CI only.

## 1.81.29 (2026-12-11), as STATUS.md had it

- 1.81.29 (add-on 2.25, **green**), QA on 1.81.27/28 and the 11" probe (Dec 11). **AD's cause:**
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

## 1.81.28 (2026-12-11), as STATUS.md had it

- 1.81.28 (add-on 2.24): the probe's pre reading fixed. Haint Blue CI 48838083267 (0e002a1): green
  but macapp (no macOS runner in 3 runs since Dec 10; release skipped); Look on the real apps
  48838083244 green. Out as a test release; the 11" probe (QA's Dec 11 review) ran on it.

## 1.81.21–1.81.27 (2026-12-10 to 12-11), as STATUS.md had them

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

## 1.81.19–1.81.20 (2026-12-09)

1.81.19 (add-on 2.15, QA on 1.81.15–1.81.18 and reports #3–#8; never published: static failed
on the new pixel check, no PIL in the static job, now `tests/png-pixel.py`): Dark no longer
applied twice (nested wrappers' marks cleared, the filter anchored to body; `look-test.sh`
`nested-dark-*`); ⌘⌥E/⌘⌥W `--no-repeat` and one toggle at a time; the look followed within
~0.25 s (bg.js waits on the panel; carrel-watch polled four times a second); report details.
The add-on update test failed at times on its first run (Chrome 159; a used profile's page ran
no add-on script); bg.js's look watcher then started from a page's ask (add-on 2.16): green.
1.81.20 = 1.81.19 under a new version. Green: Haint Blue CI 48458427535 (cbdaafb), Look on the
real apps 48457156860 (ba8b94d), Writer lab 48454263999 (1f7194a). On the 11" (Austin, reports
#9–#11, Dec 9 21:50–22:10 Central, and an iPhone slow-motion film): QA's A (four documents from
Docs' home page, Dark/Paper, focus off/on; every snapshot `doubled` 0, `middle`
div#docs-editor-container with one filter), I (held ⌘⌥E = one flip), follow speed in Docs, Word
and Writer, F (Writer's look and focus from the panel and the ghost), the first page after the
update's restart had its look, Restart in Dark with no white flash, no lag in Dark. Reports #2,
#3, #5, #8 confirmed fixed; #7 (J) open. QA's findings for 1.81.21: R (one white frame, Docs'
home page → a document), N (⌘⌥E dead after its apply started the tint), S (two background sets),
M (a wrapper pass per change in Docs' writing area), O (log flood), P (stat four times a second).

## 1.81.17–1.81.18 (2026-12-09)

1.81.17: Writer's pipe calls run on LibreOffice's main thread (the pipe stall): green (run
48390575611 after one `ui-watch.sh` flake rerun; Writer lab 48390575681). 1.81.18 (add-on 2.14;
QA on 1.81.16, report #2): an answer without a look changes nothing (never Paper); `bg.js`
answers no look when the panel doesn't answer; layout snapshots add `seen`, `drawn`, `filter`.
Green first try: Haint Blue CI 48397170743, Look on the real apps 48397170721. On the 11"
(reports #3–#8): Dark light grey on documents opened from Docs' home page (the look applied
twice: fixed in 1.81.19), ⌘⌥E repeating when held, old looks shown on switching apps.

## 1.81.16 (2026-12-09)

Docs' wrappers checked again each time (1.81.15 kept the mark, and Docs' writing area, empty
for a moment as it loaded, stayed unfiltered, bright in Dark: look-real caught it); layout
snapshots in reports; the cloud bubble in look-tabs; add-on 2.13. CI: look-real green (the
tabs check, menus, Word count and cloud bubble where they are in Color), installers and the
fresh VM green; the migrate VM stalled twice on Writer's clipboard read (STATUS, item 4).
Locally: `look-test.sh` 35 ok (its parts cases fail on 2.11 and 2.12), `addon-bg-test.js`,
`report-test.py`. look-dev runs with 1.81.14's add-on as the control: 48362564031.

## Up to 1.81.15

### Versions as of 1.81.15 (STATUS.md, 2026-12-09)

- `main`: **1.66** (official, on R2 `latest/`).
- `test/next`: **1.81.15** (pushed 2026-12-09; CI running): QA's review of 1.81.13–1.81.14.
  Docs' toolbar unclickable right of the zoom list (Austin, 1.81.14, the 11"): `#docs-chrome`
  lifted above the page's other parts. Empty static wrappers hand the look to their children
  (pop-ups in them stay put); Docs' home page and other docs.google.com pages back on
  `html { filter }`, never Word's frame handling (a big frame flipped Docs). Focus mode's desk
  under html and body in the look's colours (Dark's was light). Report logs: the close's
  counts kept, quoted names out whole, each line's time and program kept. Writer's ghost starts
  without its lock if the lock can't be had. The keyholder's probe (temporary): with
  /var/lib/carrel/look-probe, Alt+click in Docs or Word shows what's under the pointer. VM
  test: the stall branch no longer re-shows Writer's screen. Add-on 2.12.
  1.81.14 (CI green: both VMs, both installers; look-real green with the new
  tabs check; test release; Austin on the 11": "Seems like everything is fixed"): report #1. Docs' pages take the
  look on their parts (body's children), not as one filter over the whole window, as Word's
  pages always have (add-on 2.11). New check: `tests/look-tabs.py` in look-real (Austin's
  test document, focus off with the tabs panel open: the look in parts, one load, File menu
  and Docs' fixed parts where they are without the look, Dark dark). The Mac's fault itself
  doesn't happen in CI; his 11" confirmed the fix.
  1.81.13 (CI green: both VMs, both installers; look-real green; Writer lab
  green with its Switch-to check corrected on `writer-dev`, landed without a rerun; test
  release): QA's review of 1.81.7–1.81.12. Writer's ghost hands the keys back to the page on
  "Switch to…" and when Writer's screen shows with it focused; one ghost at a time; its card
  reads the toolbars' state in the background. The shutdown close leaves LibreOffice's
  Document Recovery alone (closing it meant "Discard"; the close waited 15 s), and logs counts,
  not names. Report logs: names with apostrophes or colons taken out whole. No AI: the
  catch-alls only in toolbars and menu bars (add-on 2.10). Tests: VM types on Writer's screen,
  catches a stall with LibreOffice's stacks, restarts from Docs' screen; Writer lab: Switch
  to… then typing, Dark chosen with Docs showing, the recovery at shutdown, the close with
  Docs showing.
  1.81.12 (CI green after a rerun of the migrate VM, which first stalled
  typing into Writer through its pipe with Docs' screen showing, the known stall below; Writer
  lab and look-real green; test release): Writer's ghost stays on Writer's screen (Austin, 1.81.11: it went onto Word's and
  Docs' screens, Writer's had none; it moves only while Writer's screen shows, unseen and
  unclickable until placed; a stray one goes back; Writer's tab bar opens only on Writer's
  screen); no AI: Gemini's places in Docs and Copilot's in Word hidden, Docs' Gemini requests
  blocked (add-on 2.9); in Dark the window's own scrollbar dark (Word's home page).
  1.81.11 (CI green, Writer lab and look-real green; test release; Austin: "the dark mode works
  with the haint blue colors. Looks very nice."): Austin's last three for 2.0. Two looks, Paper and Dark (Color gone; a Mac on Color
  gets Paper); Dark is Paper light for dark (Docs and Word: grays and Haint Blue only, add-on
  2.8); in Dark the screen around the apps goes dark (sway's background and edges) and so do
  the startup and shut-down screens (each look's picture from carrel-boot-screen; the shut-down
  screen follows a change at once through sway's new `startup_cover picture`, the startup ones
  from the next start); the startup progress in dark colors; Writer's ghost opens in its corner
  (it showed in the middle for a second first). 1.81.10 (CI green, test release): the lid sleeps when closed just after a wake (logind's hold-off 5 s, not 30; takes
  effect at the next restart after the update). 1.81.9 (CI green, Writer lab green): the open Writer follows the panel's look and focus mode (Austin on the 11", 1.81.8:
  Dark to Paper changed Docs and Word, Writer only at its next start); no forced GTK theme.
  1.81.8 (CI green, confirmed on Austin's Mac but for that; Writer lab green with two fixes to the lab itself, run on
  `writer-dev` and landed here without a rerun: its own profile for the pasted-text
  conversion, a bar that really takes the top 22 px): Writer's ghost's label on Debian 13's sway (a popup there: sway 1.10 clips a
  window's subsurfaces to its size). 1.81.7 (test release; main CI and look-real green; Writer lab: the
  label didn't show, and its tab and toolbar checks met a recovery window the dark picture
  left): QA's review of 1.81.2–1.81.6. Writer's ghost rebuilt to match the Docs/Word ghost
  (rows, hints, switch, card, instant label, second click closes, focus back only if the
  ghost has it); Dark shows all of Writer's text light; Dark in Word fills what its frame
  doesn't cover (add-on 2.7); the shutdown close bounded by a thread (15 s even with
  LibreOffice frozen) and closes Writer's dialogs if one blocks it; reports leave out
  document names and the session's log, keep a draft, and one stuck report doesn't hold up
  the rest; the report service requires its KV limits.
  1.81.6 (CI green, Writer lab green, test release): Writer's Dark page, second try: LibreOffice 26.x also keeps the page white in dark
  colors unless `Appearance/UseOnlyWhiteDocBackground` is off (its default is on).
  1.81.5 (test release; main CI green: both VMs, both installers; Writer lab: the setting
  reads back 2, the page still white): the dark setting where LibreOffice 25.2+ reads it.
  1.81.4 (test release; Writer lab failed on that, the rest below): Dark, a third look (Docs,
  Word, Writer; the warm tint stays on); "Report a problem" in the panel (kept on the Mac,
  sent when online; add-on 2.6).
  1.81.3 (CI green, test release): 2.0's first batch: the panel closes when you click away or switch
  apps; the keyholder's terminal follows across apps until `exit`; a brightness meter in the
  bar (the sun and the volume's meter); Writer's ghost bottom right, with Focus mode switching
  live. New dependency: `python3-gi-cairo`.
  1.81.2 (CI green, test release; confirmed on Austin's Macs): Writer saved before every
  shutdown. Versions are 1.81.x until 2.0. `main` waits: Austin wants everything released
  together as 2.0 after testing the small things.

### Verified, 1.74–1.81.15 (STATUS.md, 2026-12-09)

- Locally (1.81.15): `look-test.sh`'s new parts cases fail on 1.81.14's add-on (a palette in an
  empty wrapper 60 px down, a fixed snackbar at 673 px from the bottom, not 20, a bubble below
  the title bar under the page, a big frame turning Word's handling on, Dark's focus desk light)
  and pass on 2.12; the probe: Alt+click shows the button and holds the click, off it clicks;
  `report-test.py`'s new name case fails on the old scrubber, passes now; the ghost started with
  no runtime folder gets -1 (starts) and logs it. All of `look-test.sh` (33), `addon-bg-test.js`.
- In CI on look-dev (run 48362564031, real Docs signed out, Austin's test document, 1.81.14's
  add-on against 2.12): no cover over `#docs-chrome` in either (0 of 340 points): signed out
  there's no toolbar row, so the Mac's dead toolbar can't show in CI; the File, Help and Tools
  menus and Word count where they are in Color, taking clicks, in Paper and Dark, both. Body's
  parts (Color): `#docs-chrome` static with 4 pop-ups placed against the window,
  `#docs-sidebar-container` (0 px, static) with 2, `#docs-editor-container` 2 fixed.
- On Austin's 11" (1.81.14, 2026-12-09): Docs after focus mode goes off with the tabs panel
  open (report #1): "Seems like everything is fixed"; the scroll freeze after focus off too:
  "the scroll works now". Not fixed: the hover lag on Docs' home page.
- In CI (1.81.14): main CI green (both VMs, both installers); look-real green, and
  `look-tabs.py` on Austin's test document: Paper and Dark on Docs' parts (html unfiltered),
  one load after focus off, the tabs panel open, the File menu and Docs' fixed parts where
  they are in Color, Dark 0.0% near white.
- On Austin's 11" (1.81.13, 2026-12-09): a report from the panel reached the reports repo as
  issue #1 two seconds after it was written (the Worker with `LIMITS`); no document names in
  its logs.
- In CI (1.81.13): both VMs: typed on Writer's screen, then the panel's Restart from Docs'
  screen: the named and the untitled documents saved. Writer lab (Debian 13, sway 1.10,
  LibreOffice 26.8.3): with the ghost's card open sway's focus is the ghost; "Switch to
  Microsoft Word", then back: the focus is the document (read from sway: a virtual keyboard
  types nothing into GTK windows in a headless sway, there or here, so the first lab run's
  typing check failed for that, not the fix). Dark chosen with Docs' screen showing: Writer's
  page dark (10%) when its screen shows. After a crash, Writer behind Docs: the close returns
  at once (0 s), the recovery window stays, and the next start offers the recovery again. The
  close with Docs showing: both documents saved, LibreOffice exits 0. look-real green.
- Locally (1.81.13): the same Switch-to flow in headless sway 1.9 with a real click and
  1.81.12's ghost as the control: back on Writer's screen the focus was the ghost; with
  1.81.13's, the document.
- Locally (1.81.13; sway 1.9 headless, GTK on Python 3.12): the ghost focused (as by a click),
  Writer's screen left and shown again: the document has the keys; `back_to_writing()` (as
  "Switch to…" calls it): the document; with a floating LibreOffice window up: that window; a
  second ghost started: the first goes, one left. The close's recovery check and dialog closing
  against sample window lists (recovery alone: nothing closed). `report-test.py`: names with an
  apostrophe or a colon taken out whole. `look-test.sh`: No AI hides Gemini and Copilot, not
  a tab named "Gemini notes" or a spelling suggestion "Gemini".
- Locally (1.81.12): Writer's ghost in headless sway 1.9: 1.81.11's, started with Docs'
  screen showing, ended on Docs' screen; 1.81.12's stays on Writer's (unseen on Docs'), is in
  its corner when Writer's shows, stays there through an output change while Word's shows, and
  one moved onto Word's by hand goes back at the next switch; started with Writer's showing,
  filmed: never in the middle. `look-test.sh`: Gemini's places hidden in Docs (Paper and Dark),
  Copilot's in Word, other buttons and the page left; the add-on loads with its new network
  rule (the sign-in case).
- In CI (1.81.11): main CI green (both VMs, both installers; sway built with the new
  `startup_cover picture`). Both VMs: Dark chosen in the panel after sway started, then the
  shut-down screen is the logo on dark gray; the startup progress in its dark colors.
  look-real, on real Docs and Word in Dark: 0.00% of the screen in a colour other than gray
  or Haint Blue (Docs' page 13% bright, Word's 19%, no white). Writer lab: the ghost, started
  again while filmed (50 frames), never in the middle, in its corner at the end.
- Locally (1.81.11): the add-on's Dark in headless Chrome, read back pixel by pixel: white
  #1f1f1f, black #d1d1d1, Docs' link blue #6c94a0, its selection blue #354c52, red #979797,
  green #8b8b8b (Paper: #ffffff, #141414, #457989, #b0cfd7, #616161, #717171); a page
  shorter than the window dark to the bottom; `look-test.sh` all ok. `carrel-paper` in headless
  sway 1.9: the background goes from the paper logo page to the dark one and back (Color reads
  as Paper), once per change. The sway patch applies to sway 1.10.1 (`patch -F0`; CI builds
  it). carrel-splash picks `logo-screen-dark.rgb` only for "dark" with the picture there
  (compiled with -Werror). Writer's ghost filmed starting in headless sway 1.9: in the middle
  for 7 frames, then the corner, without carrel-panel-place's rule; in the corner from its
  first frame with it.
- In CI (1.81.10): main CI green; both VMs read logind's `HoldoffTimeoutUSec` as 5 s.
- In CI (1.81.9): main CI green (both VMs, both installers).
- In CI (1.81.9, Writer lab, LibreOffice 26.8.3): the open Writer follows the panel's look
  (its page 100% bright in Paper, 10% in Dark, 100% in Paper again) and focus mode (off: the
  toolbars, no ghost; on: no toolbars, the ghost back).
- On Austin's 11" (1.81.8, 2026-12-08): "everything works except" Writer not following a
  change of look while open (fixed in 1.81.9).
- Locally (1.81.9; LibreOffice 24.2): focus mode off from the panel with Writer open brings
  its toolbars at once. The look's live change can't be seen here: 24.2 lacks 26.8's
  ChangeTheme behaviour; the Writer lab (26.8) checks it.
- In CI (1.81.8, Writer lab on Debian 13: sway 1.10, LibreOffice 26.8.3, real clicks from a
  wlrctl pointer): hovering Writer's ghost shows its label beside it at once; a click opens the
  card above it, a second click closes it; its Focus mode row brings the toolbars back; the
  bar takes the top 22 px and two documents sit below the tab bar. Main CI: both VMs, both
  installer routes.
- In CI (1.81.7): both VMs: the panel stays open, then closes on a switch (now checked open
  just before it); "LibreOffice closed cleanly" read with the recovery pattern that can match;
  both installer routes. look-real, on the real apps: Dark on Docs (the page's middle 13% bright, 99%
  in Color) and on Word's viewer (19%, no white: 0.0% of the screen near white). Writer lab
  (Debian 13, LibreOffice 26.8.3): text set in black shows light in Dark; the ghost's card
  opens on a real click and a second click closes it; Format > Character and Save As open at
  the shutdown: saved, LibreOffice exits by itself in 1 s; the VM test's new recovery pattern
  finds nothing after a clean close and finds the document after SIGTERM.
- Locally (1.81.7; sway 1.9 headless, LibreOffice 24.2, GTK 3.24 on Python 3.12, a wlrctl
  virtual pointer): Writer's ghost hovered (the label beside it, at once), clicked (the card:
  Focus mode with its switch and hint, All documents, the other apps from a stand-in
  /api/apps), a second click closes it, Focus mode picked (the toolbars back, focus on the
  page), All documents picked (LibreOffice's Open dialog in Writing, holding the focus).
  Dark with text set in black: light on the dark page. The shutdown close: Format >
  Character open (closed through sway, LibreOffice exits 0 in ~1 s), Save As open (the same),
  LibreOffice SIGSTOPped (gives up at 15 s). Reports: names out, draft kept, stuck report
  skipped (`report-test.py`); the Worker refuses without LIMITS (`test.mjs`). `look-test.sh`:
  Dark behind Word's frame, Paper unchanged.
- Locally (1.81.4): the add-on's dark look in headless Chrome (`look-test.sh`, a dark case);
  Writer's dark look by screenshot (LibreOffice 24.2: dark menus, bars and page, light text);
  the panel's Report a problem page and three looks rendered; reports kept, sent when online,
  oldest first, refused ones set aside (`report-test.py`); the report service with a stand-in
  GitHub (`tools/report-worker/test.mjs`: an issue each, no mentions, 10 a day per Mac).

- In CI (1.81.6, Writer lab, Debian 13's LibreOffice 26.8.3): Dark reads back
  `ApplicationAppearance` 2 and `UseOnlyWhiteDocBackground` false; the dark picture's page is
  10% bright (dark bars, dark page), Color's 100%. 1.81.4's and 1.81.5's were white (100%).
  `tests/ci-apt.sh` (1.81.5's run): two jobs' first apt try stalled and was cut at ~8 min; the
  second took 3–5 min.

- In CI (1.81.3): both VMs (the panel closes on a switch to another app's screen; the
  keyholder's terminal is sticky) and both installer routes; Writer lab: the ghost's place
  and its live Focus mode switch. (The USB installer job sat ~50 min in its tool-install step,
  on GitHub's side, then passed.)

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
- Locally (sway 1.9 headless, LibreOffice 24.2, GTK on Python 3.12): the panel stays open
  when opened, closes on focus moving to another window or screen (sway's events), the
  welcome stays; Writer's ghost sits 18 px from the bottom right on Writer's screen, the page
  keeps the focus, and its switch shows and hides the toolbars, ruler and status bar live;
  the bar's brightness meter (sound-test.py).
- On Austin's Macs (1.81.2, 2026-12-08): "all worked" (the save before Restart and Shut down).
- In CI (1.81.2): in both VMs, typed into a named and an untitled Writer document (unsaved),
  then the panel's Restart (through logind): after the restart both are saved (the untitled
  one into Writing) and no recovery is pending. Writer lab: the close saves both, LibreOffice
  exits 0, no recovery window next time; the control (SIGTERM alone) brings it.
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

## Research

### The Writer pipe stall (2026-12-09)

As STATUS had it: Docs' Gemini requests blocked from docs.google.com (`noai-rules.json`; the list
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
   **1.81.17:** every pipe call that touches windows runs on LibreOffice's main thread
   (`on_main`, AsyncCallback), in the tests and the product; the save at shutdown stays on
   the pipe thread so it still works if the main thread is stuck.


### Later items in full (2026-12-09)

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

## 1.81.36 (report #24)
- **1.81.36** (add-on 2.31, **not green: macapp got no runner**): report #24: /api/home-snap takes 48 KB
  (other routes 16 KB, checked before reading), a journal line per refused snapshot, panel-post-test.py, home-look
  stand-in on the real limits. CI 7f7898b: Haint Blue 49589377645 (all but macapp green; no runner twice), Look 49589377739.


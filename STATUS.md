# Status

Updated 2026-12-11 (1.81.30). Short and current: what's released, verified, open, waiting. A new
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
- 1.81.29 (add-on 2.25): AD's redirect. Green (Haint Blue CI 48889386695, Look on the real apps
  48889386919, 8f5d248). **AD fixed on the 11"** (QA, Dec 11: one navigation per open, `light:
  none`, no white seen). Details: `docs/history.md`.
- Versions stay 1.81.x until 2.0. Austin wants everything released together as 2.0 after
  his Mac checks and QA; he decides when `main` gets it.

## Verified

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
  Older: hover lag on Docs' home page (H: the measuring is in 1.81.30).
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
1. **Next: Austin on the 11" with 1.81.30** (CI green, ready to test; QA's checks):
   1. Dark + focus on: a new blank document from Docs' home page shows the dark desk, then the focus
      page (no menus, no bright blocks). Focus off: a new blank document has menus, all dark, no
      bright blocks.
   2. Ghost off in a document -> the panel says off, Word and Writer show menus. Panel on -> every
      ghost says on. The same from the ghost on Docs' home page and from Word's and Writer's ghosts.
   3. Hover test (terminal, keyholder): `echo off | sudo tee /var/lib/carrel/hover-test` (then
      `none`, then `a`; `sudo rm` it after). On Docs' home page, reload after each change, hover down
      the list at the same pace; then Word's home page. Which feel smooth, and a journal photo:
      `sudo journalctl -b -u carrel-panel -o cat | grep 'hover '`. Reading (QA): off lags -> Docs/
      Chromium (then Debian's changelog for 156.0.8078.79 -> .149, compositor/Skia/filter items
      only); off and none smooth, a lags -> the filter (then D behind the same switch); none lags,
      off smooth -> our other home-page CSS/script. Each line ends with the page's look (`html`,
      `parts`, `none`): Word's home page is one filter on html unless a frame over 300x300 is there.
   4. Within 3 min of the restart: `sudo journalctl -b -u carrel-panel -o cat | grep 'look add-on'` photo.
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

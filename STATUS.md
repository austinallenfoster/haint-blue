# Status

Updated 2026-12-09 (1.81.20). Short and current: what's released, verified, open, waiting. A new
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
- `test/next`: **1.81.20** (add-on 2.16): QA on 1.81.15–1.81.18 + reports #3–#8 (1.81.19, never
  published: its runs failed in static before the preview). **Green**: Haint Blue CI 48458427535
  (cbdaafb, every job first try); Look on the real apps 48457156860 and Writer lab 48454263999
  on the same add-on and Writer code (a notes-and-version commit starts neither). First run
  (1f7194a, add-on 2.15): static failed only on the new pixel check (no PIL in the static job:
  now `tests/png-pixel.py`, stdlib); real Docs all green (Dark focus and four fresh opens: page
  dark, `doubled` 0); the add-on update test failed at times (a used profile's start, the page
  ran no add-on script: 2 of 4 cases, then 1 on a rerun; never before in 10 runs; passes here on
  Chrome 158, CI has 159). Suspect: bg.js's look watcher starting as the background loaded; it
  now starts from a page's ask: `update` green on ba8b94d (Look on the real apps
  48457156860, docs green too). Unproven: if `update` fails again, look elsewhere. Dark twice fixed (reports #2, #3, #5, #8: nested wrappers' marks cleared,
  the filter anchored to body; `look-test.sh` `nested-dark-*` reproduces #bbbbbb/#3f3f3f without
  the fix); ⌘⌥E/⌘⌥W `--no-repeat` and one toggle at a time; the look followed within ~0.25 s
  (bg.js waits on the panel, Writer and the screen around the apps poll faster); report
  details (`doubled`, `middle`, a snapshot per look change, `seen` errors, the add-on's switch in
  the journal, `covered: "dialog"`, `from`); low fixes. 1.81.18 (green, runs 48397170743 and
  48397170721) and earlier: `docs/history.md`.
- Versions stay 1.81.x until 2.0. Austin wants everything released together as 2.0 after
  his Mac checks and QA; he decides when `main` gets it.

## Verified

Current facts only; each version's checks are in `docs/history.md`.
- Austin's 11" (2015 Air, MacBookAir7,1): 1.81.14 fixed report #1 and the scroll freeze after
  focus off. Not fixed: hover lag on Docs' home page. Once, on the first Docs page after an
  update, the toolbar right of the zoom list took no clicks (⌘R cleared it). Earlier 1.81.x:
  Dark, Writer's live look and the save before every shutdown confirmed.
- CI on every push to `test/next`: static, both VMs (fresh; update from 1.4), both installer
  routes, real Docs and Word signed out (`look-real.py`, `look-tabs.py` on Austin's test
  document), the add-on across an update, the Writer lab (Debian 13 sway + LibreOffice 26.8).
- CI can't see: signed-in Docs (toolbar row, Gemini), the Macs' GPU, real hardware (lid,
  backlight, firmware). Those wait for Austin.

## Open, in this order

1. **Next: Austin on 1.81.20 on the 11" (green).** Ask him (signed in): open a document
   from Docs' home page in Dark with focus on, several times: never light grey (reports #2, #3,
   #5, #8; close them only once he confirms); hold ⌘⌥E: one flip; ⌘⌥E with Docs, Word and Writer
   each showing: each follows in well under a second. Writer's look and focus switches (panel and
   ghost) still work (apply_look now runs whole on LibreOffice's main thread). Still open from
   1.81.18's list: Docs' pop-ups, the account card and Share in Dark, the toolbar after focus
   off (right of the zoom list), Writer ghost → Switch to Docs → ⌘Tab back → type, a Word
   document named "Copilot test". If anything in Docs is dead: the probe (as keeper,
   `sudo touch /var/lib/carrel/look-probe`, Alt+click, photo, `sudo rm` it) or Report.
2. **QA item 2 (next version, its own): an app shows its old look for a moment** on switching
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
4. **Then QA on 1.81.20**, then Austin's okay to merge 2.0 to `main` (full CI green on that
   commit first). Before 2.0: take the probe out once the toolbar is confirmed.
5. **The Writer pipe stall: fixed in 1.81.17 (migrate VM green on 1.81.17 and 1.81.18;
   it came and went before, so keep watching the next runs).** LibreOffice runs a pipe
   call on the pipe's own thread; opening a document there built its menu bar, whose Paste
   check called `gtk_clipboard_wait_for_targets` (a nested GLib loop) off the main thread,
   and it never returned (stacks: `ci-results`, runs/48376231917/vm-migrate/). The
   product's pipe calls built toolbars the same way. Fix: `on_main` (AsyncCallback; calls
   made back from notify run on the main thread: checked locally with gdb, LibreOffice
   24.2). `carrel-writer-close` (the save before shutdown) stays on the pipe thread on
   purpose, so it works even if the main thread is stuck. If the stall returns: elsewhere.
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

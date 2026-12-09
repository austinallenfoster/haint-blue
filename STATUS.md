# Status

Updated 2026-12-09 (1.81.18). Short and current: what's released, verified, open, waiting. A new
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
- `test/next`: **1.81.18** (add-on 2.14): **green** (Haint Blue CI 48397170743, Look on the
  real apps 48397170721, first try), ready for Austin's 11" checks. QA on 1.81.16 (report #2): an answer without a look no longer means Paper
  (it changes nothing; the page keeps its last state and asks again in 0.5 s); `bg.js` answers
  no look, not "color", when the panel doesn't answer; Docs' layout snapshot adds `seen` (each
  answer's look in the first 10 s), `drawn` and `filter`. Before it: **1.81.17**: the Writer
  pipe stall fixed (calls that touch Writer's windows run on LibreOffice's main thread, tests
  and product): **green** (run 48390575611 after one `ui-watch.sh` flake rerun, the migrate
  VM included; Writer lab 48390575681). 1.81.16 (out;
  not green only for that stall), 1.81.14 (green, confirmed on the 11"), 1.81.1–1.81.13 (the
  2.0 batch, all green): notes in `docs/history.md`.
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

1. **Next: Austin on 1.81.18 on the 11" (green), then QA on 1.81.17–1.81.18.**
   Report #2 (Paper on the first document after an update, Dark set): stays open until he
   confirms. What's known: its snapshot says the page had "dark" at 3 s and 10 s, so the
   wrong answer, if that's what it was, came before 3 s; the panel keeps the look through an
   update. `look-test.sh`'s `dark-then-none` shows the old code turning Dark into Paper on an
   answer without a look. If it happens again, the report's `seen`/`drawn`/`filter` say which. Besides QA's list
   below: Writer's look and focus switches (panel and ghost) and the ghost's Open still work
   and never freeze Writer (they now run on LibreOffice's main thread). Ask Austin for these, signed in (QA's list):
   - Docs after focus off, tabs panel open and closed: the whole toolbar clicks (right of the
     zoom list too); report #1's steps; Paper and Dark.
   - Docs' pop-ups: right-click menu, a link's bubble, a chip card's copy and its snackbar
     (bottom left), Tools > Word count, Help > Search the menus, the cloud bubble.
   - The account card and Share in Dark (dark or bright?); Docs' home page: scroll the list,
     a document's ⋮ menu; Dark focus mode while a document loads (a light flash?).
   - Writer: ghost → Switch to Docs → ⌘Tab back → type without clicking.
   - A Word document named "Copilot test" (does its title show? the no-AI catch-all).
   If anything in Docs is dead: as keeper, `sudo touch /var/lib/carrel/look-probe`,
   Alt+click it, photo the label, `sudo rm /var/lib/carrel/look-probe`; or press Report: the
   report carries Docs' layout snapshots (`covered` says the toolbar was covered).
2. **Then QA on 1.81.15–1.81.16** (Austin relays it), then Austin's okay to merge 2.0 to
   `main` (full CI green on that commit first). Before 2.0: take the probe out once the
   toolbar is confirmed (or say why it stays).
3. **Hover highlights lag on Docs' home page** (Word's are fine; still on 1.81.14). Docs' home
   is on one filter again since 1.81.15. Likely the look's filter itself over a page of
   thumbnails. Not started: tell Austin the plan first (a lighter look on Docs' home page?).
4. **The Writer pipe stall: fixed in 1.81.17 (migrate VM green on 1.81.17 and 1.81.18;
   it came and went before, so keep watching the next runs).** LibreOffice runs a pipe
   call on the pipe's own thread; opening a document there built its menu bar, whose Paste
   check called `gtk_clipboard_wait_for_targets` (a nested GLib loop) off the main thread,
   and it never returned (stacks: `ci-results`, runs/48376231917/vm-migrate/). The
   product's pipe calls built toolbars the same way. Fix: `on_main` (AsyncCallback; calls
   made back from notify run on the main thread: checked locally with gdb, LibreOffice
   24.2). `carrel-writer-close` (the save before shutdown) stays on the pipe thread on
   purpose, so it works even if the main thread is stuck. If the stall returns: elsewhere.
5. **Watch:** Docs error banners from the Gemini block (`noai-rules.json` blocks it from
   docs.google.com; Stevo's list only from Drive); the first-run tour, not yet seen by someone
   new; a stale Chromium `SingletonLock` after a long-press power-off; Ubuntu mirror stalls in
   CI (bounded in `tests/ci-apt.sh`).
6. **Known, not done:** Plymouth's theme (gmux Macs only) stays on Paper; pictures inside a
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

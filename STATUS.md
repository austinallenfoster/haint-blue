# Status

Updated 2026-12-15 (1.81.36). What's released, verified, open, waiting: current facts only.
**Hard cap: 80 lines.** A version gets 3 lines here (what, CI run ids, what's left for Austin);
the per-item detail lives in its commits, and the previous version's block moves to
`docs/history.md` when the next one lands. Lasting lessons go in the right `CLAUDE.md`.

## Versions

- `main`: **1.66** (official, on R2 `latest/`). Customers update from 1.7.
- `test/next`: **1.81.36** (add-on 2.31, **not green: macapp got no runner**): report #24: the panel took POST bodies
  up to 16 KB only; /api/home-snap now 48 KB (others 16 KB, checked before reading), a journal line per refused
  snapshot, tests/panel-post-test.py + home-look stand-in on the real limits. CI on 7f7898b: Haint Blue 49589377645
  (all green but macapp: no macOS runner twice, 15 min queue, no steps), Look 49589377739 green.
- 1.81.35, 1.81.34, 1.81.33 (H-D: "b" first cut): `docs/history.md`.
- Stay on 1.81.x until 2.0; Austin decides when `main` gets it.

## Verified (current facts; per-version checks in `docs/history.md`)

- 11", 1.81.29: Dark + focus opening documents from Docs' home page, no white (AD); ghost toolbar
  and panel focus switch work.
- 11", 1.81.20: Dark never light grey (#2, #3, #5, #8); ⌘⌥E one flip; apps follow the look within
  a second; Writer's switches; no Dark lag; Restart in Dark without white. Not yet re-checked on a
  Mac after its fix: R (1.81.21); J (old look shows for a moment) is open.
- CI on every `test/next` push: static, both VMs, both installer routes, real Docs/Word signed
  out (look-real, look-tabs, look-film at 60 fps), add-on across an update, Writer lab.
- CI can't see: signed-in Docs, the Macs' GPU, real hardware (lid, backlight, firmware).

## Open, in this order

0. **R2 stays free (10 GB):** `tools/r2-prune.sh` keeps this build, newest final (1.66), `latest/`.
   Older .dmgs say "out of date". `ops/r2-prune` reruns it only with Austin's yes.
1. **Next: macapp green on 7f7898b (rerun it when runners are back), then Austin runs the snapshot on the 11"
   (1.81.36), then version B.** 11" steps: update + Restart; `echo b | sudo tee /var/lib/carrel/hover-test`; Dark:
   Docs' home page, 5 s untouched; pointer 2 s on a row in a group of 4+; its ⋮, menu open 2 s, Esc;
   `sudo journalctl -b -u carrel-panel -o cat | grep 'home page snapshot'`: three lines (rest, hover, menu) with
   "kept:" and rows' depth a number; any "snapshot refused: ..." names why (too big, kind, not JSON): tell QA.
   Report a problem; Send; `sudo rm /var/lib/carrel/hover-test`. A report + its 3 snapshot reports = 4 of the
   service's 10 a day. Read with `gh api` (that repo read-only). Close report #24 only when he confirms.
   Version B after: QA's block on 1.81.33 (B0 stand-in from the snapshot, BK, BL, BM, BJ, BG, BH).
2. **V (white from another origin into a document): QA's call, nothing built.** Real clicks show
   no white; Google's post-sign-in redirects (no user activation) remain. Evidence: `docs/history.md`
   (1.81.31 block) and `assets/paper-ext/CLAUDE.md`.
3. **Q (update test, watch):** failed twice on 1.81.34, each time a page with no add-on script at a
   start (once the old one); passed locally and on rerun. If real, customer-facing (the first page after
   an update without the look: white in Dark). Fails again: find the cause before the next version.
4. **J (own version):** hidden sway workspaces get no frame callbacks, so an app shows its old look
   on switch. Plan: patch Haint Blue's sway (`tools/sway/`) to cover uncommitted views in the
   look's colour until each commits (≤~300 ms), same after a start; film in CI, then the 11".
   Source references: `docs/history.md` (1.81.31 block).
5. **Plans only (tell Austin first):** D (on hold: H was our filter, "b" is the answer to try first);
   Control-click as right-click (#6). Finding for QA (1.81.32): the look's filter on a transparent part
   thins edges (blue's alpha doesn't follow the source's, then cut by it again): document pages' and
   Word's parts may draw text edges lighter than one filter would; b's part filters don't.
6. **Cleanup version before 2.0 (not now):** remove the keyholder's probe and H's hover switch
   (panel `hover_mode`, `HOVER_LINES`; look.js `startHover`, `leaveAlone`; "b"'s `fine*` unless it
   becomes the home page's look); decide on nav lines and
   the start-of-page probe; trim notes; no renames; keep why-comments. Then QA, then Austin's okay
   to merge 2.0 to `main` (full CI green on that commit).
7. **Watch:** Writer pipe stall (fixed 1.81.17); Docs error banners from the Gemini block; first-run
   tour unseen by someone new; stale Chromium `SingletonLock` after long-press power-off; Ubuntu
   mirror stalls (`tests/ci-apt.sh`).
8. **Known, not done:** Plymouth theme stays on Paper; pictures in documents show negative in Dark;
   optional screenshot in reports (idea only; needs Contents: write on the token).

## Reports (live)

Worker `https://haint-blue-reports.foster-austin.workers.dev` (`REPO`, `GITHUB_TOKEN`, KV `LIMITS`)
files issues in `austinallenfoster/haint-blue-reports`; #1, #2, #3, #5, #8 closed. Tell Austin what a
bug is before working on it; close only once he confirms the fix. Scheduled summary every other day.

## Waiting on Austin

- Website: say school/work accounts that sign in on their organization's page aren't supported.
- Can delete branches `test/installer`, `hold/addon-2.3` (`look-dev`, `writer-dev` are scratch).

## Later (research in `docs/history.md`)

Lid-open wake (S3 untested; click to wake is fine); CI speed-ups (when Austin says go); 2017
backlight 1.1 s read; other Mac models (plan only); renaming `carrel`; `nomodeset` on both routes or
neither (QA).

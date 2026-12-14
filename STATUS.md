# Status

Updated 2026-12-14 (1.81.34). What's released, verified, open, waiting: current facts only.
**Hard cap: 80 lines.** A version gets 3 lines here (what, CI run ids, what's left for Austin);
the per-item detail lives in its commits, and the previous version's block moves to
`docs/history.md` when the next one lands. Lasting lessons go in the right `CLAUDE.md`.

## Versions

- `main`: **1.66** (official, on R2 `latest/`). Customers update from 1.7.
- `test/next`: **1.81.34** (add-on 2.30, **green**): QA on 1.81.33, version A: A1 (Docs' home
  page snapshot in "b": rest, hover, menu, by itself), BN (report draft saved before the panel closes),
  BI (a pass that throws puts marks back; error line), BM's split flip/bare lines. CI: Haint Blue 49189065367 (9b013e2),
  Look 49191750711 (5915426: a test-only fix on top; update job green on its rerun, see Q).
- 1.81.33, 1.81.32 (H-D: "b" first cut), 1.81.31: `docs/history.md`.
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
1. **Next: Austin runs the snapshot on the 11" (1.81.34), then version B in a new chat.** Steps: update
   + Restart; `echo b | sudo tee /var/lib/carrel/hover-test`; Docs' home page (tag "Hover test: b"), wait
   3 s; hover one row 2 s; click a row's ⋮, menu open 2 s; Esc; panel → Report a problem (Paper or Dark,
   ideally one each); `sudo rm /var/lib/carrel/hover-test`. Read the issue: `gh api
   repos/austinallenfoster/haint-blue-reports/issues/N --jq .body` (attach that repo read-only).
   Then QA's version B (block on 1.81.33): B0 rebuild home-look-test's stand-in from the snapshot (say
   which parts came from it), then BK (no unlooked frame), BL (⋮ menu behind the row, Dark), BM, BJ
   (pass cost), BG (fills' background-size etc.), BH (restack check). Journal also: `split flip|bare`
   and `error in` lines (A4, A3).
2. **V (white from another origin into a document): QA's call, nothing built.** Real clicks show
   no white; Google's post-sign-in redirects (no user activation) remain. Evidence: `docs/history.md`
   (1.81.31 block) and `assets/paper-ext/CLAUDE.md`.
3. **Q (update test):** failed twice on 1.81.34 after 10 greens, other cases each time, same Chrome 160:
   start-pages "1 page without the add-on's script" + no onStartup in 10 s; once the old add-on ran at a
   start. Passed locally (Chrome 158, from 1.81.33) and on rerun. If it fails again, read its notes first.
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

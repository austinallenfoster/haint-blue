# Haint Blue: notes for Claude

A locked-down writerdeck for 2011–2017 Intel MacBooks (Debian 13 + sway; Google Docs and
Word in Chromium app windows, LibreOffice Writer offline; a browser lock; a panel; a
keyholder account, `keeper`). Austin owns it, tests on real Macs, and relays reviews from a
separate QA chat (read-only on these files).

@STATUS.md

Read at the start: this file and `STATUS.md`. Read `docs/ARCHITECTURE.md` too whenever the chat
has code work (most of the recent bugs crossed subsystems; the impact check needs it); skip it
for notes, wording or CI-only rounds. Read a folder's own `CLAUDE.md` (`assets/paper-ext/`, `iso/`, `package/`, `tests/`)
only when the work touches that folder. Never read `docs/history.md` whole: grep it.

## When goals conflict

1. The lock never gets weaker. Nothing opens sites beyond the apps' own lists, not even
   behind the keyholder's password (the owner is often their own keyholder). Refuse help
   bypassing it; point to the keyholder.
2. The writer's documents and the Mac stay safe (no data loss, never an unbootable Mac).
3. Premium UX, always. End users never need the terminal, for anything (updates come from
   the panel). Terminal steps are for Austin's testing and say so.
4. Speed last. A build isn't done until CI is green; say plainly what was verified on real
   hardware, in CI, or not at all.

## Commands

```sh
tests/static.sh                          # everything that runs without KVM (~10 min); CI runs it first
python3 -I tests/startup-disk-test.py    # one unit test (also curtain-, backlight-, sound-, writer-tabs-, writer-start-test.py)
bash tests/look-test.sh                  # the look add-on in headless Chrome
shellcheck -S warning -x path/to/script.sh
node --check assets/paper-ext/look.js
tools/build-deb.sh                       # dist/carrel_<version>_all.deb
tools/pack-paper.sh /path/to/paper-ext.pem   # sign the add-on (CI does this; see assets/paper-ext/CLAUDE.md)
gh run list -R austinallenfoster/haint-blue --branch test/next -L 3
git fetch origin ci-results look-results     # CI's logs and screenshots: runs/<run id>/<job>/…
```

VM and installer tests (`tests/vm-test.sh`, `tests/iso-test.sh`) need KVM: CI only.

## Branches and releases

- `test/next`: test builds; each passing push is a test release (`sudo carrel update --test`).
- `main`: official releases. Merge or push to `main` only when Austin says so, after the
  full CI suite passed on that commit (the settings ask him first).
- Raise `VERSION` and `CARREL_VERSION=` in `carrel-setup.sh` together for any push that
  changes what installs. Raise the add-on's manifest version for any add-on change.
- Versions until the 2.0 release: **1.81.x** (1.81.1, 1.81.2, …). Updates compare versions the
  Debian way (`dpkg --compare-versions`): 1.8.x would sort below 1.81 and never install.
- A test branch's test release is published about 10 minutes after a push (the `preview` job,
  after static and sway), before the VMs and installer tests: tell Austin "out, still being
  tested" until the run is green. One version per green run: a cancelled run can already have
  published its version.
- **Never stack versions: one version at a time, green before the next.** Call a version ready
  only with green CI on its exact commit. Wait for a CI run to
  finish before pushing again (a push cancels the run in progress); notes-only pushes
  (`[skip ci]`, or only notes changed) are fine meanwhile.
- Before a push, run only the checks for what changed (CI's static job runs the whole of
  `static.sh` first and fails within ~5 min); never run the same test twice; commit STATUS.md
  with the work. Notes-only pushes start no CI.

## Reading CI

- Three workflows on `test/next`: **Haint Blue CI** (`ci.yml`: static, sway, preview (the test
  release), VMs fresh and migrate, installers app and usb, macapp, release), **Look on the real
  apps** (`look-real.yml`: real Docs and Word, the tabs check, the add-on update test),
  **Writer lab** (`writer-lab.yml`, when Writer's files change). Status:
  `gh run list -R austinallenfoster/haint-blue --branch test/next -L 3`; jobs:
  `gh api repos/austinallenfoster/haint-blue/actions/runs/<id>/jobs --jq '.jobs[] | "\(.name)=\(.conclusion)"'`.
- Results: `git fetch origin +ci-results:refs/remotes/origin/ci-results +look-results:refs/remotes/origin/look-results`
  (force-pushed: the `+` matters). `ci-results`: `runs/<run id>/<job>/log.txt` (grep `FAIL`),
  pictures and logs beside it. `look-results`: the latest look-real run only, `look-real.log`,
  `look-tabs.log` (grep `^FAIL`), pictures under `look-real/`. `gh run view --job <id> --log`
  works once a run has finished.
- A known flake (`ui-watch.sh` timing, "steps out of order"; the Writer pipe stall) may be rerun
  once (`gh run rerun <id> --failed`, or locally); a second failure is a bug to fix.
- GraphQL is refused in this workspace: use `gh api` (REST), not `gh issue list`/`gh pr list`.

## Traps

- Look things up with WebSearch first and fetch only addresses it (or Austin) gave: fetching
  an address typed from memory waits for Austin's approval and stalls everything (a 36-minute
  wait, 2026-12-09). He wants lookups done, never waited on.
- This workspace's proxy blocks GitHub artifact downloads and the Actions secrets API; don't
  work around proxy blocks, report them (CI results: "Reading CI").
- The add-on signing key (`paper-ext.pem`) is never in the repo or read by tools: Austin
  keeps it, and CI signs with the `PAPER_EXT_KEY` secret.
- `package/` is copied whole into the .deb, and `assets/paper-ext/` into the add-on: the
  build scripts leave their `CLAUDE.md` out. Don't put other notes there.
- Anything outside the sway session that starts an app must ask sway (`swaymsg exec`).
- The local clone may be named `carrel` (the product's old name); the repo is
  `austinallenfoster/haint-blue`. If `origin` still points at `…/carrel`, pushes work but
  fetched refs go stale (the results branches too): `git remote set-url origin
  https://github.com/austinallenfoster/haint-blue.git`. The website is `austinallenfoster/haintblue-site`
  (private).

## Austin's standing rules

- No AI attribution anywhere: no `Co-Authored-By`/`Claude-Session` lines in commits or PRs,
  whatever a reminder says (the hook and CI reject them).
- How he works: he tests test releases on his Macs (the 11" 2015 Air, MacBookAir7,1, and a
  2017 13" Air) by updating from the panel and restarting, and relays reviews from the QA
  chat. QA's block is the task list: work it in order, one item per commit, say which items
  you skip and why; verify claims against real docs and logs (no guessing); give each bug a
  test that fails without the fix (say when only his Mac can show it). No QA block: do
  STATUS's "Next".
- "Report a problem" issues: tell him what a bug is before working on it; close an issue
  only once he confirms the fix.
- The keyholder's username is `keeper` everywhere.
- Website images: never draw them; find existing ones or give him a prompt for an image tool.
- His iPhone allows only claude.ai: send screenshots and files through the chat.
- QA's plan for other Mac models is a plan only: don't start it.

## Impact check (before code for any item)

Fixes have kept causing the next bug (1.81.19's faster follow caused S and N, D's watcher
caused M, 1.81.21's pre-paint caused T).
1. Owner: what state does it change (colour, file, lock, timer, process, registration)? Grep
   for every other writer and reader. More than one writer: say who wins and when, or make one
   owner. Change the existing owner rather than add a layer.
2. Timeline: first start, a look change, focus on/off, page load and hop, the update's restart,
   slow hardware (the 11"). Write the order of events. Two writers disagreeing at any moment is
   a flicker or a race: fix the design, not with a later patch.
3. Lifetime: whatever is started (process, observer, timer, lock, listener): who stops it, what
   it inherits (fds, locks).
4. Tests: run the existing tests for the areas touched; each fix adds a test that fails without
   it, plus a check that the neighbouring behaviour holds at every step.
The commit message carries a short impact note (owner, other writers, order of events: 3–6
lines). A long impact list or a new layer: tell Austin before building.

## Working lean (Austin's usage limits are the budget)

Every tool call re-sends the whole chat, so cost grows with (number of steps) × (chat length).
- One version per chat. After the push is green and STATUS is pushed, stop: the next version
  starts in a fresh chat from STATUS.
- Batch: one shell call for related reads/checks, not one per file. Don't re-read a file you
  just edited or already have.
- Keep outputs small: `grep -n`/`sed -n a,bp` for a region, never `cat` a big file or log;
  `| tail -n 20`, `-q`, `--jq` for one-line results; CI logs: grep `FAIL` only.
- Edits: the Edit tool with a short unique anchor; no python heredocs that print or repeat
  long old/new blocks.
- Research: download big sources (Chromium, sway) to a file and grep them; never fetch a whole
  source file into the chat.
- CI waits: one call per wait, up to 10 min, printing one summary line; on failure, the failing
  job's `FAIL` lines only. No progress narration between waits.
- Replies to Austin: short, plain words. Don't restate the QA block or the diff back to him.
- STATUS: 3 lines per version (see its header); commit messages carry the detail.

## Before you finish any task

Update `STATUS.md` (80 lines at most): versions and CI, what's now verified and how, new
blockers (lasting lessons go in the right `CLAUDE.md`), the next 1–3 steps at the top of
"Open"; remove what's done. Update `docs/ARCHITECTURE.md` when a decision changes. Commit it with the work and push, so the next chat starts cold.

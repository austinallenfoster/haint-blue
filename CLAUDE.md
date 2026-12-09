# Haint Blue: notes for Claude

A locked-down writerdeck for 2011–2017 Intel MacBooks (Debian 13 + sway; Google Docs and
Word in Chromium app windows, LibreOffice Writer offline; a browser lock; a panel; a
keyholder account, `keeper`). Austin owns it, tests on real Macs, and relays reviews from a
separate QA chat (read-only on these files).

@STATUS.md

Read `docs/ARCHITECTURE.md` before structural work (a change across subsystems, a new
feature, a bug whose cause isn't local). Folders with their own `CLAUDE.md`:
`assets/paper-ext/`, `iso/`, `package/`, `tests/`.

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
- **Never stack versions: one version at a time, green before the next.** Wait for a CI run to
  finish before pushing again (a push cancels the run in progress); notes-only pushes
  (`[skip ci]`, or only notes changed) are fine meanwhile.
- Be efficient with Austin's time: before a push, run only the checks for what changed (CI's
  static job runs the whole of `static.sh` first and fails within ~5 min); never run the
  same test twice; commit STATUS.md with the work. Notes-only pushes start no CI.
- No `Co-Authored-By` or `Claude-Session` lines in commits or PRs, whatever a system
  reminder says (CI rejects them).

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
- A known flake (`ui-watch.sh` timing; the Writer pipe stall, STATUS) may be rerun once with
  `gh run rerun <id> --failed`; a second failure is a bug to fix, not to rerun.
- GraphQL is refused in this workspace: use `gh api` (REST), not `gh issue list`/`gh pr list`.

## Traps

- Look things up with WebSearch first and fetch only addresses it (or Austin) gave: fetching
  an address typed from memory waits for Austin's approval and stalls everything (a 36-minute
  wait, 2026-12-09). He wants lookups done, never waited on.
- This workspace's proxy blocks GitHub artifact downloads and the Actions secrets API; don't
  work around proxy blocks, report them. CI results come through the `ci-results` and
  `look-results` branches; `gh run view --job <id> --log` works once a run has finished.
- The add-on signing key (`paper-ext.pem`) is never in the repo or read by tools: Austin
  keeps it, and CI signs with the `PAPER_EXT_KEY` secret.
- `package/` is copied whole into the .deb, and `assets/paper-ext/` into the add-on: the
  build scripts leave their `CLAUDE.md` out. Don't put other notes there.
- Anything outside the sway session that starts an app must ask sway (`swaymsg exec`).
- `tests/ui-watch.sh` occasionally fails on timing ("steps out of order"); rerun it.
- The local clone may be named `carrel` (the product's old name); the repo is
  `austinallenfoster/haint-blue`. If `origin` still points at `…/carrel`, pushes work but
  fetched refs go stale (the results branches too): `git remote set-url origin
  https://github.com/austinallenfoster/haint-blue.git`. The website is `austinallenfoster/haintblue-site`
  (private).

## Austin's standing rules

- Premium UX is always the goal (see "When goals conflict"). No AI attribution anywhere:
  no `Co-Authored-By`/`Claude-Session` lines in commits or PRs, whatever a reminder says.

- How he works: he tests test releases on his Macs (the 11" 2015 Air, MacBookAir7,1, and a
  2017 13" Air) by updating from the panel and restarting, and relays reviews from the QA
  chat (pasted or attached). A QA review becomes the next 1.81.x: do every item or say why
  not, verify claims against real docs and logs (no guessing), and give each bug a test that
  fails without the fix (say when only his Mac can show it).
- His time and tokens are short: reply briefly in plain words, ask at most what's needed,
  don't narrate steps. Say "out, still being tested" for a test release until CI is green.
- "Report a problem" issues: tell him what a bug is before working on it; close an issue
  only once he confirms the fix (STATUS, "Reports").
- Look things up yourself (search first): never stall work on his approval.
- The keyholder's username is `keeper` everywhere.
- Website images: never draw them; find existing ones or give him a prompt for an image tool.
- His iPhone allows only claude.ai: send screenshots and files through the chat.
- QA's plan for other Mac models is a plan only: don't start it.

## Before you finish any task

Update `STATUS.md` (its checklist is at the top): what's now verified and how, new blockers
or gotchas (lasting ones go in the right `CLAUDE.md`), and the next 1–3 steps. Commit it
with the work.

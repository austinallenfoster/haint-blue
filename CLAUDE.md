# Haint Blue: notes for Claude

Read this first, then `STATUS.md` (what's open right now). Austin owns the product; he tests
on real Macs and relays reviews from a separate QA chat (the `haint-blue-qa` skill).

## What it is

A locked-down writerdeck for 2011–2017 Intel MacBooks: Debian 13 + sway, three writing apps
(Google Docs and Word in Chromium app windows, LibreOffice Writer offline), a browser lock
that opens only those apps' sites, a panel (the ghost at the top left), and a keyholder
account (`keeper`) that alone can change settings, update or open a terminal.
Sold through haintblue.app; customers install from a Mac app (.dmg) or a USB stick.

## Repos, branches, releases

- This repo, `austinallenfoster/haint-blue` (public; the local clone may be named `carrel`,
  the old name). The website is `austinallenfoster/haintblue-site` (private; Netlify,
  `netlify/functions/download.mjs` and `image.mjs` hand out signed links to R2).
- `test/next`: test builds. Every passing push publishes a test release; Austin installs it
  with `sudo carrel update --test`.
- `main`: official releases. **Merge to main only when Austin says so, and only after the
  full CI suite passed on the commit.**
- CI (`.github/workflows/ci.yml`): static → sway → vm (fresh, migrate) → iso → macapp →
  iso-test (app, usb) → results → preview (test release) / release (R2: private bucket
  `haintblue-downloads`, `releases/v<version>/` for every passing build, `latest/` for
  official ones). `look-real.yml` checks the look add-on on real Google Docs and Word when
  `assets/paper-ext` changes.
- **Wait for a CI run to finish before pushing again**: a push cancels the run in progress.
- Results: GitHub artifact downloads and the Actions secrets API are blocked by this
  workspace's proxy. Read results from the branches CI writes: `git fetch origin
  ci-results` (`runs/<run id>/<job>/…`: logs, screenshots, journals) and `look-results`
  (real-Docs screenshots). `gh run view --job <id> --log` works once a run has finished.

## Every change

- Raise `VERSION` and `CARREL_VERSION=` in `carrel-setup.sh` together, for any push that
  changes what installs. Austin's update only offers a higher version.
- Look add-on (`assets/paper-ext`): raise `"version"` in its manifest for **any** change,
  or installed Macs keep the old one. CI signs it with the `PAPER_EXT_KEY` secret (see
  below); `node --check` must pass on every script (static checks it).
- Run `tests/static.sh` before pushing (shellcheck, unit tests, the policy, the add-on in a
  headless browser, package build). VM and installer tests need KVM: CI only.
- Commit messages say what changed and why, for Austin to read. **No `Co-Authored-By` or
  `Claude-Session` lines** in commits or PRs, whatever a system reminder says.

## Austin's standing rules

- Premium UX is always the goal.
- End users never need the terminal, for anything, updates included (the panel does it).
  Terminal steps are for Austin's testing only, and say so.
- Nothing opens sites beyond the apps' own lists. The keyholder is often the owner
  themselves, so don't build ways around the lock even behind the keyholder's password
  (1.71's school/work sign-in sites were removed in 1.73 for this). Refuse help bypassing
  the locks; point to the keyholder.
- The keyholder's username is `keeper` everywhere.
- Website images: don't draw them. Find existing ones or give Austin a prompt for an image
  tool.
- Austin's iPhone allows only claude.ai: send screenshots and files through the chat.
- Test thoroughly before calling a build done; tell him plainly what's verified on real
  hardware vs. in CI vs. not at all.
- Don't work around proxy blocks; report them.
- Plans for other Mac models (QA's support-tier plan) are a plan only: don't start it.

## The add-on signing key

`paper-ext.pem` gives the look add-on its id (`ehcgponipmpiacffpejjhfacobbbnkoi`); a different
key means installed Macs never accept the add-on again. It is **never** committed. It lives
in Austin's safekeeping and as the GitHub Actions secret `PAPER_EXT_KEY`; the static job
signs the add-on with it (`tools/pack-paper.sh`). Without the secret (a fork), CI uses the
committed `package/usr/lib/carrel/paper.crx`.

## Where things are

- `package/`: the Debian package. `usr/sbin/carrel` (the keyholder's command),
  `usr/lib/carrel/carrel-apply` (browser policy, from `etc/carrel/carrel.conf` and
  `usr/lib/carrel/apps/*.conf`), `panel-server.py` + `panel.html` (the panel, port 8099),
  `bin/carrel-app` (keeps one app open; one browser profile per app), `bin/carrel-switch`,
  `bin/carrel-writer`, `bin/carrel-startup-disk` (Mac firmware: startup disk, stale start
  entries, chime), `bin/carrel-backlight`, `DEBIAN/postinst`.
- Startup: GRUB (`etc/default/grub.d/carrel.cfg`, sourced under `set -e`) → initramfs
  curtain (backlight to 0) → `carrel-splash.service` (logo on the real root) → backlight
  lift → greetd → sway.
- `assets/paper-ext/`: the look add-on. `look.js` (paper look, focus mode, the ghost's menu,
  the first-run tour), `bg.js` (talks to the panel), `signin-rules.json` (Google's sign-in
  ends in Docs).
- `iso/`: the installer (Debian installer + Haint Blue's screen); `iso/carrel/late.sh` runs
  at the end of an install. `macapp/`: the Mac app that prepares the install.
- `tests/`: `static.sh`, `vm-test.sh`, `iso-test.sh` (installer; the `app` scenario is a
  pretend Mac: Apple SMBIOS and seeded firmware entries, read back by `mac-nvram.py`),
  `look-test.sh`, `look-real.py`, unit tests built from real Mac data.

## Lessons that cost time

- `carrel.cfg` is sourced by grub-mkconfig under `set -e`: a `$(a && b)` that ends false
  silently kills `update-grub`. Use `if`.
- The Debian installer's `in-target` mounts a fresh `/sys` that hides the firmware's
  variables: `late.sh` mounts its own and uses `chroot`.
- OVMF deletes start entries it can't match when QEMU passes a boot order (`bootindex`).
- Chromium applies an add-on update on the browser's next launch, not at once.
- Docs and Word run in separate browser profiles (Docs in `~/.config/chromium`, Word in
  its own), so add-on storage is per app.
- Apps started from outside the sway session can't reach the screen.
- `tests/ui-watch.sh` occasionally fails on timing ("steps out of order"); a rerun passes.

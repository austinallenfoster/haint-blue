# Haint Blue architecture

Read this for structural work: a change that crosses subsystems, a new feature, or a bug
whose cause isn't local. Day-to-day rules are in the root `CLAUDE.md`; what's open is in
`STATUS.md`.

## The product in one paragraph

A 2011–2017 Intel MacBook becomes a single-purpose writing machine. Debian 13 boots
straight into sway (a Wayland compositor) running one of three writing apps full screen:
Google Docs and Word in Chromium app windows, LibreOffice Writer offline. A browser policy
lets those windows open only their apps' sites. A panel (the ghost at the top left) holds
the settings. A keyholder account, `keeper`, alone can change the lock, update or open a
terminal; the writer can't. The owner is often their own keyholder, so the lock is the
product: nothing may open a way around it, even behind the keyholder's password.

## Subsystems

### 1. Startup (firmware → screen)

Mac firmware → GRUB → kernel → initramfs → real root → greetd → sway.

- **GRUB** (`package/etc/default/grub.d/carrel.cfg`, sourced by `grub-mkconfig` under
  `set -e`): kernel options per machine (Apple + Intel graphics + no gmux:
  `plymouth.enable=0`, `acpi_backlight=native`). grubenv carries `carrel_brightness` and
  `carrel_splash`.
- **Curtain** (`tools/curtain`, initramfs `init-top/carrel-curtain`): backlight PWM duty to
  0 before the graphics driver takes over, so the screen never flashes the console.
- **Splash** (`carrel-splash.service`, `tools/curtain/carrel-splash.c`): on the real root,
  once i915 has a screen, draws the logo picture (`/boot/grub/carrel/logo-screen.rgb`)
  into a DRM dumb buffer, hands it to the driver (`CLOSEFB`) and lifts the backlight to
  the saved brightness. It can't run in the initramfs: that lasts only 9–17 ms after i915
  probes, and anything left running loses `/dev`, `/sys` and `/run` at `switch_root`.
- **Backlight** (`carrel-backlight load`, run by `systemd-backlight@`): restores the saved
  brightness; skips its fade when the splash already lifted to it.
- **greetd** (ordered after the splash) logs the writer in; sway starts `carrel-start`.
- **Mac firmware** (`carrel-startup-disk`, at every start, after `carrel-installer-cleanup`):
  sets Apple's `efi-boot-device` to Haint Blue's EFI partition, keeps the chime muted, and
  removes start entries (`Boot####`) for partitions that are gone (a stale "Mac OS X"
  entry first in `BootOrder` cost a 2017 Air 30 s at every power-on). Once per install
  (marker `firmware-cleared-4`) it clears macOS's leftovers, as an NVRAM reset would.
  Invariants: it never removes the entry the Mac started from (`BootCurrent`), and removes
  nothing when it can't read the disks' partition ids or the firmware's variables aren't
  really there.

### 2. The session and the apps

- `carrel-start` (run by sway) holds the logo until Wi-Fi is online (up to 25 s) and opens
  the default app; `carrel-status` is the bar (app icons, Wi-Fi, battery, the panel's
  ghost); `carrel-watch` runs alongside (the look around the apps through `carrel-paper`: the
  warm screen tint, sway's background and edges, the startup cover's picture; trackpad
  settings, the Wi-Fi login window, the low-battery warning). A new look reaches the screen
  at once: the panel has sway run `carrel-paper apply` as it saves it; the watch's 2 s check
  is the catch-all.
- The looks, Paper and Dark (`/var/lib/carrel/look`, set in the panel): the add-on draws them
  in Docs and Word, `carrel-writer` in Writer, `carrel-paper` around the apps; the startup
  chain (splash, cover, progress) reads the look file at each start.
- Each app lives on its own sway workspace named after it. `carrel-switch <app>` shows the
  workspace and starts the app if needed; ⌘-Tab, the bar's icons and the ghost menu all
  use it.
- `carrel-app <app>` keeps exactly one copy of an app running (`flock` on
  `$XDG_RUNTIME_DIR/carrel-app-<app>.lock`), restarting it when its window closes.
  **Invariant: it runs only inside the sway session** (it refuses without
  `WAYLAND_DISPLAY`). Started anywhere else, it can't reach the screen but would hold the
  lock, and the app would never open again (1.71–1.74's ghost menu did exactly this).
  Anything outside the session asks sway to run it: `swaymsg exec …`. Before each browser
  window opens, `carrel-addon-ready` fetches a newer look add-on into that profile in a
  hidden browser (see 5).
- Apps are defined in `package/usr/lib/carrel/apps/*.conf` (`URL`, `PROFILE`, `SITES`,
  `BLOCKED`, `PICTURE_HOSTS`, `TYPE`, `WINDOW`). Docs uses the default Chromium profile
  (`~/.config/chromium`), Word its own (`~/.config/carrel-word`): browser state, including
  add-on storage, is per app.
- Writer (`carrel-writer`): LibreOffice in a network namespace of its own (no network at
  all), documents in `~/Writing` with backups, autosave every two minutes, the look and
  focus settings applied at each start. Shutting down or restarting never stops LibreOffice
  like a crash: logind waits on `carrel-writer-save.service` (a delay lock, up to
  `InhibitDelayMaxSec`), which runs `carrel-writer-close` as the writer: every changed
  document saved (an untitled one into Writing), then LibreOffice closed through its pipe
  (`--accept`, a file in /tmp). `/run/carrel-writer-closing` keeps it from reopening
  meanwhile. The panel only calls `systemctl` (its private /tmp can't reach the pipe), so the
  panel, the update and the power key all take the same route.

### 3. The browser lock

`carrel-apply` writes the Chromium policy (`/etc/chromium/policies/managed/carrel.json`)
from `etc/carrel/carrel.conf` and the apps' `SITES`: `URLBlocklist ["*"]` plus a
`URLAllowlist` of host/path prefixes, blocked paths, and a picture block. The policy also
force-installs the look add-on from the panel's local update URL. Chromium re-reads the
policy a few seconds after the file changes. **Invariant: the allowlist is only the apps'
own sites** (plus `EXTRA_SITES` the keyholder writes by hand). Pages the lock refuses are
logged to `/var/lib/carrel/blocked.json` for tuning the site lists (`sudo carrel blocked`).

### 4. The panel and the keyholder

`panel-server.py` (root, `127.0.0.1:8099`, every request needs the `X-Writerdeck` header
and a local Host) serves `panel.html` and a JSON API: `/api/status`, `/api/look`,
`/api/apps`, `/api/switch`, Wi-Fi (`/api/networks`, `/api/connect`, `/api/forget`,
`/api/portal`), Bluetooth (`/api/bt…`), `/api/sound`, `/api/touchpad`, `/api/timezone`,
`/api/usb`, `/api/update`, `/api/keyholder…` (lock, maintenance terminal), `/api/blocked`,
`/api/doctor`, `/api/poweroff`, `/api/reboot`. Keyholder actions check the `keeper`
password, with a growing wait after wrong ones. Updates install from the panel without a
password and never need the terminal.

### 5. The look add-on (`assets/paper-ext`)

An MV3 Chromium extension, force-installed by policy, signed with `paper-ext.pem` (id
`ehcgponipmpiacffpejjhfacobbbnkoi`; CI signs with the `PAPER_EXT_KEY` secret). `look.js`
(content script in Docs and Word) draws the looks, focus mode, the ghost button's menu and
the first-run tour; `bg.js` relays to the panel (`/api/look` every 2 s, plus one ask held by the panel until the look
changes (`?wait=<stamp>`), on which every app page asks again at once; apps, switching,
the tour's mark, the blocked-pages log, layout snapshots). `signin-rules.json` sends Google's
post-sign-in page to Docs; `noai-rules.json` blocks Docs' Gemini requests.

- **The looks** are SVG `url(#haint-paper|dark)` filters: Paper is grayscale with blues
  turned Haint Blue; Dark is Paper turned light-for-dark by one more matrix. Where they go:
  - Docs' document page: on body's children, never one filter on `html` (on the Macs' GPU,
    Chromium left Docs' full editor half drawn under a whole-window filter: report #1).
    A filter makes its element the containing block and stacking context of everything in
    it, so empty static wrappers (Docs keeps pop-ups in them) pass the look to their children
    (`data-haint-parts`, checked again on every pass and on body's mutations; an element that
    stops being a wrapper clears the marks inside it too, and the filter only follows chains of
    marks from body: a mark left inside a filtered part filtered twice, Dark came out light
    grey, reports #2, #3, #5, #8), and
    `#docs-chrome` (title bar, menus, toolbar) is lifted above the later parts (a later part
    once covered the toolbar). html and body get the look's colours directly.
  - Docs' home page and other docs.google.com pages: one filter on `html`.
  - Word: its outer page filters body's children except the big frame; the frame filters
    itself. Never Word's frame handling on docs.google.com.
  - What no filter covers (the window's own scrollbar, space outside the root) is coloured
    directly in Dark.
- **From the first frame**: look.js puts the look in only once the panel answers, so `bg.js`
  registers a small CSS file for the look in use (`pre/*.css`, `scripting.registerContentScripts`),
  which Chrome puts in before a page is built: html and body in the look's white (the focus desk
  on Docs' document pages with focus on) until look.js marks html as its own look goes in. From
  the mark, look.js's look style is the only owner of that colour (`paint`; focus mode's style
  reads it from `--haint-page`), and a page left by a focus hop keeps its whole look (`hold`).
- **Focus mode**: Docs opens its own minimal editor (`/view?rm=minimal`). While focus mode is on,
  `bg.js`'s session rule (declarativeNetRequest) redirects a document's /edit request there before
  anything commits (one navigation: Chromium's paint holding keeps the page before on screen until
  the minimal editor draws; a page replaced before its first frame left only its background colour,
  the 11"'s white, QA's AD); `docsGo` hops after commit for anything the rule misses, with a loop
  guard. **One focus setting** (Austin, QA's AQ on 1.81.29): the panel's, for every app and page.
  Every ghost (Docs' home page, documents, Word, Writer) always shows and switches that setting:
  the web ghosts through `bg.js` (POST `/api/look {focus}`; the rule follows before the page hears
  back; other pages told at once; the freshest panel answer wins, so an ask sent before a write
  can't undo it), Writer's by POSTing itself (`carrel-writer`, which follows the setting, owns
  Writer's bars). No tab or app has a focus state of its own.
  A new document opens at `/document/(u/N/)create` and Docs swaps in `/d/ID/edit` by history
  (QA's AP): `/create` is a document page from its start (parts, the desk, `pre-doc`); `bg.js`
  tells the page when the address changes, and `docsGo` takes it to the minimal editor if focus
  is on, unless the writer has already typed, clicked or pressed a key there (QA's AS): then it
  stays at /edit in focus mode's style until the setting changes.
  Docs' focus mode is colours only: changing Docs' layout broke clicks and scrolling (1.66).
  Word: its bars hidden.
- **No AI**: `NO_AI` hides Gemini's and Copilot's places (Stevo's AI Blocklist, plus a button
  naming them inside a toolbar or menu bar only, never the writer's own words).
- **Layout snapshots**: a Docs document page sends its layout 3 s and 10 s after it starts
  (boxes and element names, never words; what's at the toolbar's middle, `covered` if not the
  toolbar's; why it loaded). The panel keeps six in memory; reports carry them.
- **The keyholder's probe** (temporary, for Austin's testing): `/var/lib/carrel/look-probe`
  present → `/api/look` says `probe` → Alt+click shows what's under the pointer.
- **The hover-lag test** (temporary, QA's H; out in the cleanup version): `/var/lib/carrel/hover-test`
  (`off`, `none`, `a`, `b`; absent or anything else `a`) → `/api/look` says `hover` and `hoverSet`, and
  the stamp carries it, so a change wakes the held ask; a home page takes the mode in its first
  answer and reloads once into a new one (sessionStorage guard), naming its mode in a small tag at
  the top left while the file sets it, plus one `page start` line. Docs' home page: `off` leaves it alone (only measuring), `none` drops
  the look's filter, `a` as now, `b` the look in small parts (QA's H-D): every url() filter "moves
  pixels" in Chromium, so any change under one filter re-filters all it covers (a row's hover, the
  whole window). From body down, a small element (1/8 of the window) or one whose own paint can't be
  split takes the filter when nothing in it is placed or stacked against something outside; else it's
  split and its background given as the look shows it (the same matrices, worked out in JS). Each
  part's filter puts it over the colour behind it, then cuts back to what's painted (in the flow) or
  uses its own alpha (fixed/absolute/sticky), so edges match one filter. Since 2.29 (QA on 1.81.32:
  real Docs' rows were split, hover and selected colours frozen or bare): a small box with escapes is
  tried whole and kept only if its absolute escapes don't move and nothing outside would restack over
  a z-index one (`fineTry`, decided in the same task); fills are a gradient image over the page's own
  colour, which stays readable, and a split box's colour is read again as pointer or focus moves
  (`fineHover`); its ::before/::after are filtered on their own (`data-haint-fpse`, nothing in it
  flooded); class/style/hidden/open/aria-hidden/aria-selected changes outside a part re-look at the
  nearest box whose parent was looked at (`fineRecords`, before the frame), its parents only while
  what escapes changes; the whole page at the start, on resize, every 10 s only when idle. `fineRun`
  alone owns the marks (`data-haint-fine/fill/fpse/flift/fmenu/fhide`; the whole pass runs idle only when a change counter moved; an html gate holds a's filter until b's first pass), `fineStyle` and those filters; a look
  change only flips the per-look rules. "b" lines also name up to 12 split boxes with own paint
  (`hover docs b: split start|change …`: classes, position, z, size, why split, why own paint). After the
  BT (1.81.38): while a ⋮ bubble is shown, the boxes holding it keep their whole/split decision (`fineHolding`, derived
  from the marks at the start of each pass, never stored) so its offsetParent stays what Closure measured; a
  liftable box holding it skips the "under"/measure tests (`fineWhere`); lines `hover docs b: bubble show|+300ms|+1s`,
  `bubble kept`, `row uncovered at click`. A failed first pass takes the part marks off (`fineMarksOff`).
  first pass, `split flip|bare+|bare- n/30` lines name each box that goes whole → split (its try's
  why) or whose bare state comes or goes, and what it holds; a pass's first exception is one
  `error in` line, and a pass that throws puts its parts' marks back first (QA on 1.81.33, A3, A4). Test: `tests/home-look-test.py`. Docs' and Word's home pages send `hover <docs|word> <mode>: …` lines
  (frame intervals, Event Timing for pointerover/mouseover, long animation frames, which look) per
  5 s of pointer movement, 30 a page; the panel logs them (600 a run).
  In "b", Docs' home page also sends its structure at three moments (QA on 1.81.33, A1: no test can
  sign in, so fixes rest on this): `rest` (2 s after the first whole pass once a row list is in),
  `hover` (the pointer on a row 1 s), `menu` (300 ms after the first pop-up after a click or key):
  tag and class names, the computed values that decide stacking and paint, boxes, our marks, why
  split; never words, ids, links or the page's data-* (`snapTake`, reads only; its observer and
  listeners stop after the three). The panel keeps the newest of each (`/api/home-snap`); a report
  carries them in 24 KB of its 48 KB of logs (rest numbered, the others as lines that differ).

Updates: Chromium doesn't switch to a new add-on while the old one is in use, and an open
app page always uses it (it asks for the look every 2 s), so a downloaded update waits for
the browser's next start, where it goes in before any page opens. And a page keeps the
script it started with: a newer one can't take it over (`look.js` stops at its
injected-twice check). So `carrel-addon-ready`, run by `carrel-app` before the window opens,
fetches a newer shipped add-on in a hidden browser on the profile: the first start after an
update then runs only the new one. `bg.js` asks the panel which add-on ships and fetches a
newer one at once, switching to it only within a minute of the browser's start (then
reloading the pages that still run the old one), otherwise leaving it for the next start.
Test: `tests/addon-update-e2e.py`. The panel's `/api/look` also says which add-on ships
(`addon`) and whether the focus-mode tour was shown in any app (`tour`).

### 6. Install

- **Mac app** (`macapp/`, a `.dmg`): checks the Mac, makes a FAT partition `CARRELINST` with
  the installer, and starts it.
- **Installer** (`iso/`): the Debian installer behind Haint Blue's own full-screen paper
  screen (`iso/carrel-ui`, `carrel-screen`: draws the screen, keeps it on top, records
  anything that draws over it; bterm off with `fb=false`). It erases macOS, installs, and
  `iso/carrel/late.sh` installs the Haint Blue package and clears the Mac's firmware
  entries (with its own mounts and `chroot`, not `in-target`).
- First start: `carrel-installer-cleanup` deletes `CARRELINST` and grows the system
  partition.

### 7. Build, test, release

`tools/build-deb.sh` (the package), `build-iso.sh` (installer image), `build-macapp.sh`,
`build-sway.sh` / `build-wlroots.sh` (Haint Blue's patched builds), `pack-paper.sh` (signs
the add-on). CI runs every test (`.github/workflows/ci.yml`) and publishes: packages to
GitHub releases (pre-releases for `test/next`; `carrel update` downloads from there) and
installer files to R2 (`tools/r2-publish.sh`), which the website hands out through signed
links. R2 is Cloudflare's free tier (10 GB) and each build's files are ~1.5 GB, so after each
upload `tools/r2-prune.sh` deletes every `releases/v<v>/` but this build's and the newest
final's; `latest/` is never touched. A .dmg asks `haintblue.app/api/image` for its own version's
image (it checks the fingerprint built into it, and its boot files match that image), so an
older .dmg gets `no_such_version` and says it's out of date: download the newest one from the
buyer's downloads page (the site's `/api/download` always signs `latest/`). Until 1.81.24 every green test build
stayed (82 GB).

### 8. Reports ("Report a problem")

The panel's page keeps each report in `/var/lib/carrel/reports` (with the version, the Mac's
model and Haint Blue's own logs: its journal units, failed services, Writer's log, the Docs
layout snapshots; document names scrubbed; never the session's output; at most 48 KB of logs; in the
hover test's "b", Docs' home page snapshot goes whole in up to 3 reports of its own, `<id>-snap<n>`,
queued right after it and named in it) and sends it when
online, oldest first, every 15 min, to a Cloudflare Worker (`tools/report-worker/worker.js`,
address in `package/usr/lib/carrel/report-url`). The Worker needs `REPO`, `GITHUB_TOKEN` and
a KV binding `LIMITS` (10 a day per address, 200 in all, each report filed once) and opens
one issue per report in the private repo `austinallenfoster/haint-blue-reports`, as Austin
(his token). Claude reads and closes those issues with `gh api` (REST only; GraphQL is
refused in these sessions). A scheduled task, "Haint Blue reports summary" (every other day,
7:03 Central), reads new ones read-only and sends Austin a summary.

## Never

- Weaken the lock, even behind the keyholder's password; never add sites beyond the apps'.
- Stop Writer like a crash (SIGTERM, killall): shutdowns go through logind and
  `carrel-writer-save`. Never close LibreOffice's Document Recovery window (closing = Discard).
- Start an app from outside the sway session (`carrel-app` holds the lock): `swaymsg exec`.
- Put one CSS filter on a whole Docs document page, or change Docs' layout in focus mode.
- Remove the firmware start entry the Mac started from, or touch firmware variables when the
  disks' ids can't be read.
- Ask a writer to use a terminal; terminal steps are for Austin's testing and say so.
- Read or use `paper-ext.pem`; add `Co-Authored-By`/`Claude-Session` lines (CI rejects them).
- Push while a CI run is in progress (it cancels it), or merge to `main` without Austin.

## Why these choices

- **Debian + sway**: stable, small, a Wayland compositor that keeps one app full screen,
  with no desktop around it to escape into.
- **Chromium app windows + policy**: Docs and Word as they are, with Google's and
  Microsoft's own sign-in; the policy is enforced by the browser itself, not by the
  model or a proxy.
- **Writer offline in its own network space**: a writing app that works without Wi-Fi and
  can't open anything online.
- **A keyholder instead of a password on the writer**: the writer can't undo the lock in a
  weak moment; the keyholder can maintain the machine.
- **Mac app installs**: customers start from macOS, which they already have, with no USB
  stick needed.

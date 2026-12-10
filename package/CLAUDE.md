# The package (package/)

Copied whole into the .deb by `tools/build-deb.sh` (which leaves this file out). Paths
mirror the installed system.

- Raise `VERSION` and `CARREL_VERSION=` in `carrel-setup.sh` for any change here.
- `etc/default/grub.d/carrel.cfg` is sourced by `grub-mkconfig` under `set -e`: a
  `$( a && b )` that ends false silently kills `update-grub`. Use `if`. `tests/static.sh`
  sources it for all eight Apple/Intel/gmux combinations.
- `DEBIAN/postinst` runs on every install and update: keep it idempotent; never leave a
  machine that can't start.
- `usr/lib/carrel/carrel-apply` writes the browser policy. The allowlist is only the apps'
  own sites (and the keyholder's hand-written `EXTRA_SITES`): never add a way to open more.
- `usr/lib/carrel/panel-server.py` runs as root. Anything it starts in the writer's session
  goes through sway (`swaymsg exec`): `bin/carrel-app` refuses to run outside the session.
- `usr/lib/carrel/bin/carrel-startup-disk` writes the Mac's firmware memory: never remove
  the entry the Mac started from (`BootCurrent`); remove nothing when the partitions or
  the firmware's variables can't be read. Unit test: `tests/startup-disk-test.py`; the
  pretend-Mac install test reads the real variable store back.
- The startup chain (curtain, splash, backlight) is subtle: read `docs/ARCHITECTURE.md`
  before changing it. Unit tests: `tests/curtain-test.py`, `tests/backlight-test.py`.
- The keyholder's username is `keeper`. The keyholder's command is `usr/sbin/carrel`; its
  terminal steps are for maintenance, never something an end user must do.
- Writer's windows reach its screen by app id (`apps/writer.conf` `WINDOW`, written as a sway
  `assign` by `carrel-apply`): documents are `libreoffice-…`, but LibreOffice's windows that
  belong to no document (its recovery window after a crash) are `soffice`. Never move a
  window after it opens: 1.80 did, and the recovery window flickered between screens.
- LibreOffice's lock files after a power cut are empty (written without fsync): it takes over
  its own well-formed leftover locks, not empty ones (a question, or the document read-only).
  Writer starts with `--nolockcheck`, and `haint-blue.xcd` turns `UseDocumentOOoLockFile` off:
  LibreOffice still writes `.~lock` files, but takes over one already there (sfx2 docfile.cxx).
- In Dark, Writer shows all text in the automatic (light) color, on screen only
  (`Accessibility/IsAutomaticFontColor`): text pasted from Google Docs is black on every span.
- Never stop Writer like a crash. Every shutdown and restart goes through logind, and
  `carrel-writer-save.service` holds it (a delay lock; `InhibitDelayMaxSec` in
  `logind.conf.d/carrel.conf`) while `bin/carrel-writer-close` saves every document (an
  untitled one into Writing) and closes LibreOffice through its pipe (`--accept`, a file in
  /tmp: the panel's private /tmp can't reach it, so the panel only calls `systemctl`).
  `/run/carrel-writer-closing` keeps carrel-app and carrel-writer from reopening it meanwhile.
  With LibreOffice's Document Recovery up (a crash, Writer reopened behind another app's
  screen, never visited) the close does nothing: closing that window means "Discard", and the
  shutdown's SIGTERM keeps the recovery data. Its log counts what it saved, never names.
- The panel window closes when sway says the focus went elsewhere (another window, another
  app's screen), not on GTK's focus events: the same on a Mac and in headless tests (no
  keyboard there, so GTK never sees focus). The welcome is exempt. The keyholder's terminal is
  sticky (follows across apps) until `exit`.
- Writer's ghost is `bin/carrel-writer-ghost`, a tiny window sway keeps on Writer's screen
  (assign, no_focus, floating; bottom right, as the add-on's ghost sits in Docs and Word).
  **sway moves a floating window that's moved (`move [absolute] position`, a rule's or a
  command's) onto the screen showing at that spot** (`container_floating_move_to`): so the
  ghost moves itself only while Writer's screen shows, and a stray one goes back first; until
  it's placed it draws nothing and takes no clicks (floating windows open in the middle).
  1.81.11's rule moved it as it opened and it landed on Docs' or Word's screen. The same holds
  for any floating window with a screen of its own (Writer's tab bar opens only on Writer's). Its Focus mode switch works live through LibreOffice's pipe. Drawing needs
  `python3-gi-cairo`. It matches the add-on's ghost row for row (look.js makeButton,
  buildMenu, menuItem, focusSwitch): change both together. Keep its window 40 px: a bigger one
  takes clicks near the corner from the page, even with an input region (QA, sway 1.9). Its
  hover label is a window of its own with the ghost as parent: a popup (`move_to_rect`) on
  sway 1.10+ (Debian 13's), which clips a window's subsurfaces to its size; a subsurface on
  1.9 (placed with `move`, its top level with the ghost's: GDK doesn't map one above and left
  of its parent), where a popup without a grab didn't show. CI's Writer lab runs Debian 13's
  sway; this workspace has 1.9. The menu is a Gtk.Menu styled as the
  card. After a pick, the typing goes back to the page only if the ghost still has the focus.
  A click gives the ghost sway's focus, and sway gives a screen back its last focus: "Switch
  to…" hands the keys to the page before it leaves, and Writer's screen shown with the ghost
  focused hands them to a floating LibreOffice window (a dialog, the recovery window) or the
  document (QA, 1.81.12: back on Writer's screen, typing went nowhere). One ghost at a time
  (a lock in the runtime folder; a newer one makes an older one go).
  Without sway's rules for it loaded (an update before its restart) it doesn't start.
- The lid: `logind.conf.d/carrel.conf` (suspend on close; `HoldoffTimeoutSec=5s`, so a lid
  closed just after a wake still sleeps: logind's default ignores the lid for 30 s after a
  start or wake). logind reads it at start: a change takes effect at the next restart.
- The brightness keys run `bin/carrel-brightness`, which tells the bar (a tick, as for the
  volume): the sun (U+E006 in the icon font, `tools/icon-font`) with the volume's meter.
- The looks: Paper and Dark (`/var/lib/carrel/look`; Color went in 1.81.11: Austin, "it adds
  nothing"; a stored `color` reads as paper everywhere). Dark is Paper light for dark: the
  add-on's paper filter plus one matrix (Docs and Word: grays and Haint Blue only),
  LibreOffice's own dark mode for Writer, a dark strip for Writer's tabs, and the screen around
  the apps: `bin/carrel-paper` sets sway's background, its window edges and the startup cover's
  picture (`startup_cover picture`, Haint Blue's sway patch) for the look, so the shut-down
  screen is the look chosen last. The startup screens follow the look from the next start:
  `carrel-boot-screen` makes each look's picture (`menu.png`/`menu-dark.png`,
  `logo-screen.rgb`/`logo-screen-dark.rgb`), and carrel-splash, carrel-fb-logo, carrel-session
  and carrel-start-progress (`boot/progress-dark`) read the look file. Not Plymouth's theme
  (Macs with gmux only): it's in the startup image, so it stays on paper.
  The open Writer follows the panel's look and focus mode within a second (`carrel-writer`
  `follow_panel`): the settings through its pipe, then LibreOffice's `.uno:ChangeTheme` with
  the automatic scheme, which applies its dark mode to every window (GTK's dark variant for
  the menus) as its own options page does. No `GTK_THEME` in Writer's environment: it would
  pin the menus dark. The warm screen tint (`bin/carrel-paper`) is on with Paper and Dark,
  off with Color (Austin: less blue light at night).
  The screen around the apps follows a new look at once: the panel's `set_look` has sway run
  `carrel-paper apply` (`screen_follows`), ⌘⌥E applies its own, and `carrel-watch` checks
  every 2 s as the catch-all (1.81.19-1.81.20 polled four times a second instead). One change
  to the screen at a time: `carrel-paper` takes a lock (fd 8) and reads the look inside it.
  **Nothing it leaves running may hold a lock:** gammastep starts with fds 8 and 9 closed, and
  the toggle drops its own (fd 9) before applying (1.81.20: gammastep inherited it, and every
  later ⌘⌥E waited 5 s and did nothing). `tests/paper-lock-test.sh`.
- Report a problem: `panel-server.py` keeps each report in `/var/lib/carrel/reports` (0700),
  then sends it to the address in `report-url` (this folder; `https://` only) whenever the Mac
  is online, oldest first, every 15 minutes. The service is `tools/report-worker` (a
  Cloudflare Worker that files a GitHub issue). Without `report-url`, reports only wait: 2.0
  must not ship without it. Reports carry Haint Blue's own logs, never what's written:
  document names are taken out of the report's copy (`without_names`), and the session's own
  log (greetd: the apps' output) isn't read. A half-written report is kept as it's typed (the
  panel closes on a click away). The Worker refuses everything without its `LIMITS` binding.
- LibreOffice's settings move between versions, and it ignores settings it doesn't know:
  Debian 13's (26.8 in CI) keeps the dark application colors under `Common/Appearance`, 24.x
  under `Common/Misc`; 26.x also keeps the page white unless
  `Appearance/UseOnlyWhiteDocBackground` is off. Check a new setting against the version Debian 13 installs (the Writer
  lab reads settings back through LibreOffice), not this workspace's 24.2.

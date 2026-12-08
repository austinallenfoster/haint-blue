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
  Writer starts with `--nolockcheck`, and `haint-blue.xcd` turns `UseDocumentOOoLockFile` off.

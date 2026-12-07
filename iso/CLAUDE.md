# The installer (iso/)

The Debian installer behind Haint Blue's own full-screen paper screen. `tools/build-iso.sh`
builds the image; only `iso/carrel/`, `iso/carrel-ui/` and the GRUB configs go into it.

- `iso/carrel/late.sh` runs at the end of an install: installs the Haint Blue package, then
  clears the Mac's firmware entries with `carrel-startup-disk --clear-macos
  --forget-installer`. It mounts the new system's `/proc`, `/sys`, `/dev` and efivarfs
  itself and uses `chroot`: `in-target` mounts a fresh `/sys` that hides the firmware's
  variables (1.43–1.71 cleared nothing because of it).
- `iso/carrel-ui/` (`carrel-screen`) draws the install screen, keeps it on top and logs
  every time something draws over it (`carrel-screen: overdrawn` in the kernel log).
  `fb=false` in `grub-usb.cfg` / `grub-app.cfg` keeps the installer's bterm off; the USB
  route also has `nomodeset` (both routes or neither: an open question).
- Two routes: the Mac app (`app`: a FAT partition `CARRELINST`, removed at the first start)
  and a USB stick (`usb`).
- Test: `tests/iso-test.sh app|usb` (KVM, CI only). It films the install (`boot-film.py`)
  and fails on any frame that isn't the install screen. The `app` scenario is a pretend Mac
  (Apple SMBIOS, and firmware entries like a 2017 Air's, read back by `mac-nvram.py`). These
  tests check Haint Blue's decisions, not Apple's firmware.

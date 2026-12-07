## Installer image test: app (2026-12-07 04:19Z, carrel-os-1.71.iso)

- ✅ Install screen up from the installer's first moments
- ✅ Haint Blue's install screen came up (the erase question on paper)
- ✅ Paper the whole way from the boot menu into the install (no installer screen)
- ✅ Installer finished and restarted (no network at all)
- ✅ The install screen in every frame of the install (9635 frames in 214.96 s (44.8 a second))
- ✅ Nothing drew over the install screen (as it saw it; bterm never ran)
- ✅ The install screen stayed up to the end
- ❌ The Mac's firmware memory after the install: start entries for erased macOS or the installer's partition still there: 0081;BootOrder still starts the old entries: 0081,0001,0000,0002;
- ✅ macOS partitions gone
- ✅ New layout: one EFI partition and Haint Blue's system partition
- ✅ Installer partition kept through the install
- ✅ Haint Blue 1.71 installed
- ✅ Haint Blue's sway installed (1.10.1-2+carrel1.71)
- ✅ Haint Blue's libwlroots-0.18 installed (0.18.2-3+carrel1.71)
- ✅ No Broadcom driver without a Broadcom Wi-Fi chip
- ✅ Kernel updates held
- ✅ Debian's online sources set up for later updates
- ✅ Package folders cleaned up
- ✅ Keyholder account 'keeper' set up
- ✅ Open-source notices on the machine
- ✅ Haint Blue's startup screen (paper with the logo) (60 of 60 early looks)
- ❌ The Mac's firmware memory after the first start: start entries for erased macOS or the installer's partition still there: 0081;BootOrder still starts the old entries: 0081,0001,0000,0002;
- ❌ Installer partition still there after first start
- ❌ Haint Blue's partition didn't grow (see partitions-after-first-start.txt)
- ❌ Haint Blue's screen not up on first start (0 bar pixels)
- ✅ No Haint Blue service failed on first start

**RESULT: FAILED**

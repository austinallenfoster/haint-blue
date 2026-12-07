# Tests (tests/)

- `static.sh`: everything that runs without KVM (shellcheck, unit tests, the policy,
  `look-test.sh`, the package build). Run it before every push. CI's static job runs it.
- One test at a time: `python3 -I tests/<name>-test.py`; `bash tests/look-test.sh`;
  `bash tests/ui-watch.sh` (occasionally fails on timing; rerun it).
- `vm-test.sh fresh|migrate`: a full Haint Blue in QEMU (KVM, CI only); shots and logs go to
  the `ci-results` branch (`runs/<run id>/vm-<scenario>/`).
- `iso-test.sh app|usb`: the installer, start to finish (KVM, CI only). `app` is a pretend
  Mac: Apple SMBIOS, no disk boot index (OVMF deletes start entries it can't match to
  QEMU's boot order), and firmware entries seeded with `virt-fw-vars` (`mac-nvram.py`).
- Unit tests built from real Mac data (registers, `efibootmgr -v`, timings) test Haint
  Blue's decisions, not Apple's firmware or Intel's hardware: Austin's Macs are the final
  check, so say which kind of test verified a change.
- A new bug gets a test that fails without the fix (check that it does) before it's
  called fixed.
- `vm-test.sh` and `iso-test.sh` run with `pipefail`: `vm "cmd" | grep -q …` fails whenever
  `cmd` exits non-zero, even if grep matches. For a command expected to fail (a refusal),
  read its output first (`out=$(vm "cmd" 2>&1)`), then grep that (1.76's first run).

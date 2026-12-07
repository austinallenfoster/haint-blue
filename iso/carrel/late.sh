#!/bin/sh
# Haint Blue installer, last step: install Haint Blue into the new system from the image's own
# package folder (no internet), with the same setup script the online install uses.
. /usr/share/debconf/confmodule
. /cdrom/carrel/ui/ui.sh
log() { logger -t carrel "$*"; echo "carrel: $*" > /dev/ttyS0 2>/dev/null || true; }
db_settitle carrel/title
repo=/var/cache/carrel-repo
wifi=/var/cache/carrel-wifi
mkdir -p "/target$repo" "/target$wifi"
cp -a /cdrom/carrel/repo/. "/target$repo/"
cp /cdrom/carrel/carrel-setup.sh "/target$repo/"
# The Broadcom Wi-Fi driver is a separate folder: on the image (carrel/wifi), or put next to
# the image on the installer partition by the Mac app (carrel-wifi), which can fetch it from
# Debian itself.
if [ -f /cdrom/carrel/wifi/Packages.gz ]; then
  cp -a /cdrom/carrel/wifi/. "/target$wifi/"
elif [ -f /hd-media/carrel-wifi/Packages.gz ]; then
  cp -a /hd-media/carrel-wifi/. "/target$wifi/"
else
  log "no Wi-Fi driver folder found"
fi
log "installing Haint Blue into the new system"
mkdir -p /target/var/log/installer
cp /var/log/carrel-ui*.log /target/var/log/installer/ 2>/dev/null || true
folders=$repo
[ -f "/target$wifi/Packages.gz" ] && folders="$repo $wifi"
if in-target env CARREL_OFFLINE_REPO="$folders" CARREL_ADMIN_USER=keeper \
     sh -c "bash $repo/carrel-setup.sh install > /var/log/carrel-install.log 2>&1"; then
  log "Haint Blue installed"
  rm -rf "/target$repo" "/target$wifi"
  # A clean first start: clear the entries macOS left in the firmware's memory (as an NVRAM
  # reset does), with the start entries for the erased macOS and for the Mac app's installer
  # partition (deleted at the first start), and set the startup disk, so the Mac goes straight
  # to Haint Blue, with no half-minute search on the Apple logo and nothing for the owner to do.
  if [ -d /sys/firmware/efi ]; then
    # The new system's own view of the firmware's memory: its /proc, /sys and /dev, and the
    # firmware's variables (efivarfs) mounted over its /sys, all by hand and run with chroot.
    # (in-target mounts a fresh /sys over everything, which hid the variables: an installer
    # test on a pretend Mac found the clearing did nothing, and the chime and startup disk
    # couldn't be written. It also keeps the output from this log.)
    mounted=""
    grep -q ' /target/proc ' /proc/mounts || { mount -t proc proc /target/proc && mounted="/target/proc $mounted"; }
    grep -q ' /target/sys ' /proc/mounts || { mount -t sysfs sysfs /target/sys && mounted="/target/sys $mounted"; }
    grep -q ' /target/dev ' /proc/mounts || { mount -o bind /dev /target/dev && mounted="/target/dev $mounted"; }
    if ! grep -q ' /target/sys/firmware/efi/efivars ' /proc/mounts; then
      mount -t efivarfs efivarfs /target/sys/firmware/efi/efivars && mounted="/target/sys/firmware/efi/efivars $mounted"
    fi
    log "the firmware's memory: $(ls /target/sys/firmware/efi/efivars 2>/dev/null | wc -l) variables"
    chroot /target env PATH=/usr/sbin:/usr/bin:/sbin:/bin LANG=C.UTF-8 \
      /usr/lib/carrel/bin/carrel-startup-disk --clear-macos --forget-installer 2>&1 | while IFS= read -r l; do log "$l"; done
    for m in $mounted; do umount "$m" 2>/dev/null || umount -l "$m" 2>/dev/null || true; done
  fi
else
  log "Haint Blue install failed (see /var/log/carrel-install.log)"
  tail -n 25 /target/var/log/carrel-install.log 2>/dev/null | while IFS= read -r l; do log "  $l"; done
  mkdir -p /target/var/log/installer && cp /var/log/syslog /target/var/log/installer/syslog-carrel-failed 2>/dev/null
  rm -rf "/target$repo" "/target$wifi"
  ui_off "Haint Blue's install failed"
  debconf-loadtemplate carrel /cdrom/carrel/carrel.templates
  db_input critical carrel/install-failed || true
  db_go || true
fi

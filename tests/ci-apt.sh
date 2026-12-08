#!/bin/bash
# Installs packages on the CI runner, retrying when Ubuntu's mirrors hiccup. Each try is
# bounded: a stalled mirror once held this step for 40 minutes (1.81.3), then 30+ (1.81.4).
set -u
for attempt in 1 2 3 4; do
  start=$SECONDS
  if sudo timeout 420 apt-get update -qq -o Acquire::Retries=3 -o Acquire::http::Timeout=30 \
     && sudo timeout 480 apt-get install -y -qq -o Acquire::Retries=3 -o Acquire::http::Timeout=30 "$@" >/dev/null; then
    echo "apt: installed in $((SECONDS - start)) s (try $attempt)"
    exit 0
  fi
  echo "apt try $attempt failed or stalled after $((SECONDS - start)) s; retrying in 20 seconds" >&2
  sudo dpkg --configure -a >/dev/null 2>&1 || true   # if a stalled try was stopped mid-install
  sleep 20
done
exit 1

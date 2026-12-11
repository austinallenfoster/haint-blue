#!/bin/bash
# Keeps Haint Blue's R2 bucket inside Cloudflare's free 10 GB: each build's installer files are
# about 1.5 GB (the image alone 1.46 GB), and every green test build used to add another
# releases/v<v>/ folder (82 GB by 1.81.24). After each upload, CI's release job runs this to
# delete every releases/v<v>/ folder except:
#   - <keep>: the build just uploaded (macapp.yml rebuilds its app; sources.yml reads its image),
#   - the newest final release (GitHub's "latest" release), so its own folder stays whole.
# An older final's .dmg asks haintblue.app/api/image for its own version, gets no_such_version
# (404), and the app says it's out of date and to download the newest one (since the second 1.81.24 .dmg, Mac app run 48625453995's commit 8fd32d84).
# latest/ (what the website hands out) and anything not named releases/v<v>/ are never touched.
# If GitHub can't say which release is the newest final, nothing is deleted.
#
#   tools/r2-prune.sh <keep version>        R2_PRUNE_DRY=1 to only list what would go
#
# Needs the R2 secrets (as tools/r2-publish.sh), GH_TOKEN and GITHUB_REPOSITORY.
set -euo pipefail
KEEP=${1:?version to keep}
BUCKET=${R2_BUCKET:-haintblue-downloads}
REPO=${GITHUB_REPOSITORY:-austinallenfoster/haint-blue}
if [[ -z ${R2_ENDPOINT:-} ]]; then
  # shellcheck source=tools/r2-env.sh
  . "$(dirname "$0")/r2-env.sh"
fi
EP=(--endpoint-url "$R2_ENDPOINT")

final=$(gh api "repos/$REPO/releases/latest" --jq .tag_name 2>/dev/null) || final=
final=${final#v}
if [[ ! $final =~ ^[0-9]+(\.[0-9]+)+$ ]]; then
  echo "::warning::R2 prune: GitHub didn't say which release is the newest final ('$final'), so nothing was deleted."
  exit 0
fi
echo "R2 prune: keeping releases/v$KEEP/ (this build) and releases/v$final/ (newest final), and latest/"

prefixes=$(aws s3api list-objects-v2 --bucket "$BUCKET" --prefix releases/ --delimiter / \
  --query 'CommonPrefixes[].Prefix' --output text "${EP[@]}")
gone=0
for p in $prefixes; do
  [[ $p =~ ^releases/v([0-9]+(\.[0-9]+)+)/$ ]] || continue
  v=${BASH_REMATCH[1]}
  [[ $v == "$KEEP" || $v == "$final" ]] && continue
  if [[ ${R2_PRUNE_DRY:-0} == 1 ]]; then
    echo "R2 prune (dry run): would delete $p"
  else
    aws s3 rm "s3://$BUCKET/$p" --recursive "${EP[@]}" --only-show-errors
    echo "R2 prune: deleted $p"
  fi
  gone=$((gone + 1))
done
echo "R2 prune: $gone old build folder(s)"

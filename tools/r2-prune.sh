#!/bin/bash
# Keeps Haint Blue's R2 bucket inside Cloudflare's free 10 GB: each build's installer files are
# about 1.5 GB (the image alone 1.46 GB), and every green test build used to add another
# releases/v<v>/ folder (82 GB by 1.81.24). After each upload, CI's release job runs this to
# delete every releases/v<v>/ folder except:
#   - <keep>: the build just uploaded (macapp.yml rebuilds its app; sources.yml reads its image),
#   - every final release (each non-pre-release on GitHub): a shipped .dmg asks haintblue.app/api/image
#     for its own version's image and checks it against the fingerprint built into it, so a
#     final's image must stay as long as its .dmg could be on someone's Mac.
# So only older test builds go (a test .dmg older than the newest test build can't install).
# latest/ and anything not named releases/v<v>/ are never touched. If GitHub's list of releases
# can't be read, nothing is deleted.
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

finals=$(gh api --paginate "repos/$REPO/releases?per_page=100" --jq '.[] | select(.prerelease == false and .draft == false) | .tag_name' 2>/dev/null) || finals=
finals=$(printf '%s\n' "$finals" | sed -n 's/^v\([0-9][0-9.]*\)$/\1/p')
if [[ -z $finals ]]; then
  echo "::warning::R2 prune: GitHub's list of final releases couldn't be read, so nothing was deleted."
  exit 0
fi
echo "R2 prune: keeping releases/v$KEEP/ (this build), every final ($(echo $finals)), and latest/"

prefixes=$(aws s3api list-objects-v2 --bucket "$BUCKET" --prefix releases/ --delimiter / \
  --query 'CommonPrefixes[].Prefix' --output text "${EP[@]}")
gone=0
for p in $prefixes; do
  [[ $p =~ ^releases/v([0-9]+(\.[0-9]+)+)/$ ]] || continue
  v=${BASH_REMATCH[1]}
  [[ $v == "$KEEP" ]] && continue
  grep -qxF "$v" <<< "$finals" && continue
  if [[ ${R2_PRUNE_DRY:-0} == 1 ]]; then
    echo "R2 prune (dry run): would delete $p"
  else
    aws s3 rm "s3://$BUCKET/$p" --recursive "${EP[@]}" --only-show-errors
    echo "R2 prune: deleted $p"
  fi
  gone=$((gone + 1))
done
echo "R2 prune: $gone old build folder(s)"

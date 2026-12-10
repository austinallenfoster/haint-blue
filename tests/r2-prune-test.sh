#!/bin/bash
# tools/r2-prune.sh against a pretend bucket (fake aws and gh on PATH): old test builds go; this
# build, the newest final, latest/ and anything else stay; if GitHub can't name the newest final,
# nothing goes. And CI's upload runs the prune.
set -euo pipefail
cd "$(dirname "$0")/.."
t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
mkdir "$t/bin"
cat > "$t/bin/aws" <<'EOF'
#!/bin/bash
echo "aws $*" >> "$LOG"
case "$1 $2" in
  "s3api list-objects-v2") echo "${PREFIXES:-None}" ;;
  "s3 rm") ;;
  *) exit 1 ;;
esac
EOF
cat > "$t/bin/gh" <<'EOF'
#!/bin/bash
echo "gh $*" >> "$LOG"
[[ -n ${FINAL_TAGS:-} ]] || exit 1
tr ' ' '\n' <<< "$FINAL_TAGS"
EOF
chmod +x "$t/bin/"*
export PATH="$t/bin:$PATH" LOG="$t/log" R2_ENDPOINT=https://fake GITHUB_REPOSITORY=x/y
fail=0
ok() { echo "ok: $1"; }
bad() { echo "FAIL: $1"; fail=1; }
deleted() { grep -o 's3://haintblue-downloads/[^ ]*' "$LOG" | sed 's#s3://haintblue-downloads/##' | sort | tr '\n' ' '; }

# 1. Old test builds go; this build, every final, and anything else stay.
: > "$LOG"
PREFIXES=$'releases/v1.5/\treleases/v1.66/\treleases/v1.81.22/\treleases/v1.81.23/\treleases/v1.81.24/\treleases/notes/' \
  FINAL_TAGS='v1.66 v1.5' bash tools/r2-prune.sh 1.81.24 > "$t/out"
got=$(deleted)
want="releases/v1.81.22/ releases/v1.81.23/ "
[[ $got == "$want" ]] && ok "deletes only old test builds (finals 1.5 and 1.66 stay)" || bad "deleted '$got', want '$want'"
grep -q 'latest/' <(deleted) && bad "touched latest/" || ok "latest/ untouched"

# 2. Dry run deletes nothing.
: > "$LOG"
PREFIXES=$'releases/v1.81.22/\treleases/v1.81.24/' FINAL_TAGS=v1.66 R2_PRUNE_DRY=1 \
  bash tools/r2-prune.sh 1.81.24 > "$t/out"
[[ -z $(deleted) ]] && grep -q 'would delete releases/v1.81.22/' "$t/out" && ok "dry run" || bad "dry run deleted or didn't list"

# 3. GitHub's list of finals can't be read: nothing goes.
: > "$LOG"
PREFIXES=$'releases/v1.81.22/\treleases/v1.81.24/' FINAL_TAGS='' bash tools/r2-prune.sh 1.81.24 > "$t/out"
[[ -z $(deleted) ]] && ! grep -q 'list-objects' "$LOG" && ok "no finals known: nothing deleted" || bad "deleted without knowing the finals"

# 4. An empty bucket (aws prints None): nothing goes, no error.
: > "$LOG"
PREFIXES=None FINAL_TAGS=v1.66 bash tools/r2-prune.sh 1.81.24 > "$t/out" && [[ -z $(deleted) ]] \
  && ok "empty bucket" || bad "empty bucket"

# 5. The upload runs the prune, with GH_TOKEN in CI's step.
grep -q 'r2-prune.sh" "\$V"' tools/r2-publish.sh && ok "r2-publish runs the prune" || bad "r2-publish doesn't run the prune"
grep -A8 'Installer files to R2' .github/workflows/ci.yml | grep -q 'GH_TOKEN' && ok "CI gives the prune GH_TOKEN" || bad "no GH_TOKEN for the prune in ci.yml"

exit $fail

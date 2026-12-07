#!/bin/bash
# `carrel allow-signin`: the keyholder allows a school's or company's own sign-in page (and
# takes it back), in a scratch folder. Only plain site names get into the list, and the
# browser lock (carrel-apply) only takes plain site names from it.
# shellcheck disable=SC2034   # out, out2 and list are read in expect's conditions (eval)
set -euo pipefail
cd "$(dirname "$0")/.."
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
fail=0
sed -e "s#^SIGNIN_SITES=.*#SIGNIN_SITES=$T/signin-sites#" \
    -e "s#^need_root() .*#need_root() { :; }#" \
    -e "s#/usr/lib/carrel/carrel-apply#echo applied >> $T/applied#" \
    -e "s#^CONF=.*#CONF=$T/none.conf#" \
    package/usr/sbin/carrel > "$T/carrel"
c() { bash "$T/carrel" "$@" 2>&1; }
expect() {   # what, test
  if eval "$2"; then echo "ok    $1"; else echo "FAIL  $1"; fail=1; fi
}
c allow-signin "https://Login.School.edu/saml2?SAMLRequest=abc" >/dev/null
c allow-signin sso.example.co.uk >/dev/null
out=$(c allow-signin login.school.edu)
expect "allowed from a whole address, by its name; twice is once" \
  '[[ $(grep -v "^#" "$T/signin-sites") == $'"'"'login.school.edu\nsso.example.co.uk'"'"' && $out == *"already allowed"* && $(wc -l < "$T/applied") == 2 ]]'
out=$(c allow-signin "*.evil.com" || true)
out2=$(c allow-signin "localhost" || true)
expect "a wildcard or a bare name is refused" \
  '[[ $out == *"isn'"'"'t a site'"'"'s name"* && $out2 == *"isn'"'"'t a site'"'"'s name"* && $(grep -vc "^#" "$T/signin-sites") == 2 ]]'
list=$(c allow-signin)
expect "the list" '[[ $list == *"  login.school.edu"* && $list == *"  sso.example.co.uk"* ]]'
c allow-signin --remove LOGIN.school.edu >/dev/null
expect "taken back" '[[ $(grep -v "^#" "$T/signin-sites") == sso.example.co.uk && $(wc -l < "$T/applied") == 3 ]]'
c allow-signin --remove sso.example.co.uk >/dev/null
list=$(c allow-signin)
expect "none left" '[[ $list == *"None yet."* ]]'

# carrel-apply reads the list: plain names only (a hand edit can't add anything else).
mkdir -p "$T/root/etc/carrel"
cp package/etc/carrel/carrel.conf "$T/root/etc/carrel/"
printf '# a comment\nlogin.school.edu\n"*", "file://*\nnot a name\nidp.example.org\n' > "$T/root/etc/carrel/signin-sites"
sed -e "s#/etc/#$T/root/etc/#g; s#/var/lib/carrel#$T/root/var/lib/carrel#g" package/usr/lib/carrel/carrel-apply > "$T/apply"
CARREL_LIB_DIR=$PWD/package/usr/lib/carrel bash "$T/apply" >/dev/null 2>&1
expect "the browser lock allows the listed sign-in sites, and nothing else from the file" \
  'python3 -I -c "
import json, sys
a = json.load(open(sys.argv[1]))[\"URLAllowlist\"]
assert \"login.school.edu\" in a and \"idp.example.org\" in a, a
assert not any(\"file\" in x or x == \"*\" or \" \" in x or x.startswith(\"#\") for x in a), a
" "$T/root/etc/chromium/policies/managed/carrel.json"'
exit $fail

#!/bin/sh
# Nothing is published until the APK actually contains what this release claims.
#
#   scripts/prepublish.sh <signed.apk> <versionCode> <versionName> [dex-marker ...]
#
# Blocks the publish (exit 1) when: the badging does not match, the assets in the APK are not
# byte-identical to the repo's app files, or a native marker the release depends on is missing
# from classes.dex. 1.94 went out with a failed native compile because this check ran after the
# publish instead of before it.
set -e
APK="$1"; CODE="$2"; NAME="$3"; shift 3
BT="${BT:-$HOME/sdk/bt/android-14}"; JH="${JH:-$HOME/dl/jdk-17.0.21.1+2}"
export PATH="$JH/bin:$BT:$PATH"
fail() { echo "GATE FAIL: $1"; exit 1; }

aapt2 dump badging "$APK" | head -1 | grep -q "versionCode='$CODE' versionName='$NAME'" || fail "badging is not $CODE/$NAME"
for f in app.js index.html sw.js; do
  a=$(unzip -p "$APK" "assets/$f" | sha256sum | cut -d' ' -f1)
  b=$(sha256sum "app/$f" | cut -d' ' -f1)
  [ "$a" = "$b" ] || fail "assets/$f differs from app/$f"
done
for m in "$@"; do
  n=$(unzip -p "$APK" classes.dex | strings | grep -c -- "$m" || true)
  [ "$n" -gt 0 ] || fail "native marker '$m' is not in classes.dex"
done
# The manifest and the binary must describe the same release: the 2.11 push shipped the APK a
# moment before version.json carried its hash.
VJ="app/version.json"
[ -f "$VJ" ] || fail "no $VJ"
vcode=$(python3 -c "import json;print(json.load(open('$VJ'))['code'])")
vname=$(python3 -c "import json;print(json.load(open('$VJ'))['name'])")
vsha=$(python3 -c "import json;print(json.load(open('$VJ'))['sha256'])")
[ "$vcode" = "$CODE" ] || fail "version.json code $vcode is not $CODE"
[ "$vname" = "$NAME" ] || fail "version.json name $vname is not $NAME"
[ "$vsha" = "$(sha256sum "$APK" | cut -d' ' -f1)" ] || fail "version.json sha256 does not match the APK"
echo "GATE OK: $CODE/$NAME carries its assets and every native marker, and version.json matches the APK"

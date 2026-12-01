#!/usr/bin/env bash
# Usage: verify-determinism.sh <fixtureDir> [concurrency] [concurrencyB]
# Renders twice, compares video framemd5 and audio md5. File hash is informational (RESEARCH A6).
# If concurrencyB is given, the second render uses it (exploratory cross-concurrency check).
set -euo pipefail
cd "$(dirname "$0")/.."

DIR="${1:?fixtureDir required}"
C="${2:-2}"
CB="${3:-$C}"
OUT="out/det"
mkdir -p "$OUT"

pnpm run pipeline render --dir "$DIR" --out "$OUT/a.mp4" --concurrency "$C" >/dev/null
pnpm run pipeline render --dir "$DIR" --out "$OUT/b.mp4" --concurrency "$CB" >/dev/null

vmd5() { ffmpeg -v error -i "$1" -map 0:v -f framemd5 - | grep -v '^#'; }
amd5() { ffmpeg -v error -i "$1" -map 0:a -f md5 -; }
fhash() { shasum -a 256 "$1" | cut -d' ' -f1; }

VA=$(vmd5 "$OUT/a.mp4"); VB=$(vmd5 "$OUT/b.mp4")
AA=$(amd5 "$OUT/a.mp4"); AB=$(amd5 "$OUT/b.mp4")
FE=false; VE=false; AE=false
[ "$(fhash "$OUT/a.mp4")" = "$(fhash "$OUT/b.mp4")" ] && FE=true
[ "$VA" = "$VB" ] && VE=true
[ "$AA" = "$AB" ] && AE=true

echo "{\"fixture\":\"$DIR\",\"concurrency\":\"$C/$CB\",\"framemd5Equal\":$VE,\"audioMd5Equal\":$AE,\"fileHashEqual\":$FE}"
if [ "$VE" = true ] && [ "$AE" = true ]; then exit 0; fi
if [ "$VE" != true ]; then diff <(echo "$VA") <(echo "$VB") | head -5 >&2 || true; fi
exit 1

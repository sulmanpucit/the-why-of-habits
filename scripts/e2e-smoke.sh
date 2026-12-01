#!/usr/bin/env bash
# End-to-end happy-path assertion: render fixtures/short45 and verify the MP4 via ffprobe.
# RED until Plan 07 implements `pnpm pipeline render` and the fixture; GREEN afterwards.
set -euo pipefail

cd "$(dirname "$0")/.."

DIR="fixtures/short45"
OUT="out/short45.mp4"
PROPS="out/short45.props.json"

mkdir -p out
pnpm run pipeline render --dir "$DIR" --out "$OUT" --concurrency 2

fail() { echo "FAIL: $1" >&2; exit 1; }

[ -f "$OUT" ] || fail "output file $OUT missing"

probe_v() { ffprobe -v error -select_streams v:0 -show_entries "stream=$1" -of default=nw=1:nk=1 "$OUT"; }

W=$(probe_v width);        [ "$W" = "1080" ]      || fail "width=$W (expected 1080)"
H=$(probe_v height);       [ "$H" = "1920" ]      || fail "height=$H (expected 1920)"
C=$(probe_v codec_name);   [ "$C" = "h264" ]      || fail "codec_name=$C (expected h264)"
P=$(probe_v pix_fmt);      [ "$P" = "yuv420p" ]   || fail "pix_fmt=$P (expected yuv420p)"

A=$(ffprobe -v error -select_streams a:0 -show_entries stream=codec_name -of default=nw=1:nk=1 "$OUT")
[ "$A" = "aac" ] || fail "audio codec_name='$A' (expected aac)"

[ -f "$PROPS" ] || fail "props file $PROPS missing"
EXPECTED=$(node -e 'const p=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log((p.audioDurationMs+p.tailMs)/1000)' "$PROPS")
ACTUAL=$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$OUT")
node -e 'const [e,a]=process.argv.slice(1).map(Number);process.exit(Math.abs(e-a)<=1.0?0:1)' "$EXPECTED" "$ACTUAL" \
  || fail "duration=$ACTUAL (expected ~$EXPECTED within 1.0s)"

echo "PASS: $OUT is 1080x1920 h264/yuv420p with aac audio, duration ${ACTUAL}s"

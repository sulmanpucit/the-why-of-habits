#!/usr/bin/env bash
# Offline dry-run smoke: real render, no network. RED until plan 02-06 adds `pipeline dry-run`.
set -euo pipefail

cd "$(dirname "$0")/.."

fail() { echo "FAIL: $1" >&2; exit 1; }

BASE="out/dry-run-smoke"
STATE="$BASE/state"
RUNS="$BASE/runs"
RUN="$RUNS/2026-12-03-pushing-your-chair-in"

rm -rf "$BASE"
mkdir -p "$STATE"
cp data/topics.json data/history.json "$STATE/"

pnpm run pipeline dry-run --offline --topic pushing-your-chair-in --date 2026-12-03 \
  --state-dir "$STATE" --out-root "$RUNS" --concurrency 2 || fail "dry-run command failed"

for f in video.mp4 metadata.json qa.json run.json; do
  [ -f "$RUN/$f" ] || fail "$RUN/$f missing"
done

node -e 'const r=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));process.exit(r.offline===true&&r.cleared===false&&r.qaPassed===true&&r.exitCode===0?0:1)' "$RUN/run.json" \
  || fail "run.json flags wrong (need offline=true cleared=false qaPassed=true exitCode=0)"

V="$RUN/video.mp4"
probe_v() { ffprobe -v error -select_streams v:0 -show_entries "stream=$1" -of default=nw=1:nk=1 "$V"; }
W=$(probe_v width);      [ "$W" = "1080" ]    || fail "width=$W (expected 1080)"
H=$(probe_v height);     [ "$H" = "1920" ]    || fail "height=$H (expected 1920)"
C=$(probe_v codec_name); [ "$C" = "h264" ]    || fail "codec_name=$C (expected h264)"
P=$(probe_v pix_fmt);    [ "$P" = "yuv420p" ] || fail "pix_fmt=$P (expected yuv420p)"
A=$(ffprobe -v error -select_streams a:0 -show_entries stream=codec_name -of default=nw=1:nk=1 "$V")
[ "$A" = "aac" ] || fail "audio codec_name='$A' (expected aac)"
D=$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$V")
node -e 'const d=Number(process.argv[1]);process.exit(d>=30&&d<=60?0:1)' "$D" || fail "duration=$D (expected 30-60s)"

cmp data/topics.json "$STATE/topics.json" || fail "topics.json changed"
cmp data/history.json "$STATE/history.json" || fail "history.json changed"

echo "PASS: offline dry run"

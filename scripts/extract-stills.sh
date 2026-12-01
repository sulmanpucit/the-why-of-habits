#!/usr/bin/env bash
# Usage: extract-stills.sh <mp4> <outDir>  -> PNG frames at 0s, 2s, 25/50/75%, last second.
set -euo pipefail
MP4="${1:?mp4 required}"
OUT="${2:?outDir required}"
mkdir -p "$OUT"
DUR=$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$MP4")
grab() { ffmpeg -v error -y -ss "$2" -i "$MP4" -frames:v 1 "$OUT/$1.png"; }
grab t00_0s 0
grab t01_2s 2
for p in 25 50 75; do grab "t_p$p" "$(awk -v d="$DUR" -v p="$p" 'BEGIN{printf "%.2f", d*p/100}')"; done
grab t_last "$(awk -v d="$DUR" 'BEGIN{printf "%.2f", d-1}')"
ls "$OUT"/*.png

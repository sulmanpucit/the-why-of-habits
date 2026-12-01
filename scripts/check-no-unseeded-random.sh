#!/usr/bin/env bash
# Fails if non-deterministic APIs appear in render-path source (T-01-09).
set -uo pipefail
cd "$(dirname "$0")/.."
if grep -rnE 'Math\.random|Date\.now|new Date\(|performance\.now|crypto\.getRandomValues' packages/video/src packages/core/src; then
  echo "FAIL: unseeded randomness / time source found" >&2
  exit 1
fi
echo "PASS: no unseeded randomness in packages/video/src or packages/core/src"

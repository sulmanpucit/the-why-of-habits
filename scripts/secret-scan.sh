#!/usr/bin/env bash
# D-08 public-repo guard: fail if tracked files contain credential-shaped strings.
# Default: scan git-tracked files. `--tree <dir>`: scan every regular file under <dir> (state branch checkout)
# and also fail if any media file is present.
set -uo pipefail
cd "$(dirname "$0")/.."
PATTERN='1//0[A-Za-z0-9_-]{20,}|GOCSPX-[A-Za-z0-9_-]{10,}|ya29\.[A-Za-z0-9_-]{10,}|EAA[A-Za-z0-9]{30,}|-----BEGIN (RSA |EC )?PRIVATE KEY|aws_secret|hc-ping\.com/[0-9a-f-]{20,}|[0-9]{8,10}:[A-Za-z0-9_-]{35}'
FAIL=0

if [ "${1:-}" = "--tree" ]; then
  DIR="${2:-}"
  if [ -z "$DIR" ] || [ ! -d "$DIR" ]; then
    echo "FAIL: --tree requires an existing directory" >&2
    exit 1
  fi
  if grep -rnE --exclude-dir=.git "$PATTERN" "$DIR" 2>/dev/null; then
    echo "FAIL: secret-shaped string found in state tree" >&2; FAIL=1
  fi
  if find "$DIR" -path "$DIR/.git" -prune -o -type f \( -name '*.mp4' -o -name '*.m4a' -o -name '*.mp3' -o -name '*.wav' -o -name '*.png' \) -print | grep -q .; then
    echo "FAIL: media file in state tree" >&2; FAIL=1
  fi
  [ "$FAIL" = 0 ] && echo "PASS: state tree clean"
  exit $FAIL
fi

if git ls-files -z -- . ':!:.planning' ':!:docs' ':!:pnpm-lock.yaml' ':!:scripts/secret-scan.sh' | xargs -0 grep -nE "$PATTERN" 2>/dev/null; then
  echo "FAIL: secret-shaped string found" >&2; FAIL=1
fi
if git ls-files | grep -E '(^|/)\.env(\..*)?$' | grep -v '\.example$'; then
  echo "FAIL: tracked .env file" >&2; FAIL=1
fi
[ "$FAIL" = 0 ] && echo "PASS: secret scan clean"
exit $FAIL

#!/usr/bin/env bash
# D-08 public-repo guard: fail if tracked files contain credential-shaped strings.
set -uo pipefail
cd "$(dirname "$0")/.."
PATTERN='1//0[A-Za-z0-9_-]{20,}|GOCSPX-[A-Za-z0-9_-]{10,}|ya29\.[A-Za-z0-9_-]{10,}|EAA[A-Za-z0-9]{30,}|-----BEGIN (RSA |EC )?PRIVATE KEY|aws_secret'
FAIL=0
if git ls-files -z -- . ':!:.planning' ':!:docs' ':!:pnpm-lock.yaml' ':!:scripts/secret-scan.sh' | xargs -0 grep -nE "$PATTERN" 2>/dev/null; then
  echo "FAIL: secret-shaped string found" >&2; FAIL=1
fi
if git ls-files | grep -E '(^|/)\.env(\..*)?$' | grep -v '\.example$'; then
  echo "FAIL: tracked .env file" >&2; FAIL=1
fi
[ "$FAIL" = 0 ] && echo "PASS: secret scan clean"
exit $FAIL

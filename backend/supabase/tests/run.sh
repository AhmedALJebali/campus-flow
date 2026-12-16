#!/usr/bin/env bash
# Runs every database test file in its own transaction (rolled back).
# Usage: supabase/tests/run.sh   (expects a freshly reset + seeded database)
set -uo pipefail
cd "$(dirname "$0")"
export PGHOST=${PGHOST:-localhost} PGPORT=${PGPORT:-54322} PGUSER=${PGUSER:-postgres}
DB=${DB:-zidio}
psql -q -d "$DB" -v ON_ERROR_STOP=1 -f 00_helpers.sql >/dev/null || exit 1
pass=0; fail=0
for f in [0-9][1-9]_*.sql; do
  out=$( { echo 'begin;'; cat "$f"; echo 'rollback;'; } | psql -X -q -d "$DB" -v ON_ERROR_STOP=1 2>&1 )
  n=$(grep -c 'ok - ' <<<"$out")
  if grep -q -E 'FAIL|ERROR' <<<"$out"; then
    fail=$((fail+1)); echo "✗ $f ($n passed before failure)"; grep -E 'FAIL|ERROR' <<<"$out" | head -5
  else
    pass=$((pass+1)); echo "✓ $f ($n assertions)"
  fi
done
echo "files passed: $pass, failed: $fail"
[[ $fail -eq 0 ]]

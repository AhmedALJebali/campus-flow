#!/usr/bin/env bash
# Recreate the local test database from scratch: bootstrap -> migrations -> seed.
# Usage: scripts/db-reset.sh [--no-seed]
set -euo pipefail
cd "$(dirname "$0")/.."
PGHOST=${PGHOST:-localhost}; PGPORT=${PGPORT:-54322}; PGUSER=${PGUSER:-postgres}
DB=${DB:-zidio}
export PGHOST PGPORT PGUSER
psql -q -d postgres -v ON_ERROR_STOP=1 -c "drop database if exists $DB with (force)" -c "create database $DB"
psql -q -d "$DB" -v ON_ERROR_STOP=1 -c "alter database $DB set search_path = \"\$user\", public, extensions"
psql -q -d "$DB" -v ON_ERROR_STOP=1 -f supabase/local/bootstrap.sql
for f in supabase/migrations/*.sql; do
  echo "apply $(basename "$f")"
  psql -q -d "$DB" -v ON_ERROR_STOP=1 -f "$f"
done
if [[ "${1:-}" != "--no-seed" && -f supabase/seed.sql ]]; then
  echo "seed"
  psql -q -d "$DB" -v ON_ERROR_STOP=1 -f supabase/seed.sql
  rm -rf .local-storage
  DATABASE_URL="postgres://$PGUSER@$PGHOST:$PGPORT/$DB" node scripts/seed-storage.mjs
fi
# Tell a running PostgREST (local gateway) to reload its schema cache.
psql -q -d "$DB" -c "notify pgrst, 'reload schema'" >/dev/null || true
echo "database $DB ready"

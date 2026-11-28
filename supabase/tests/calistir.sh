#!/usr/bin/env bash
# Yerel PostgreSQL üzerinde şemayı kurar ve RLS testlerini çalıştırır.
# Kullanım: PGURL=postgres://... supabase/tests/calistir.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=crm_test_$$
psql "${PGURL:-postgres:///postgres}" -qc "create database $DB" >/dev/null
trap 'psql "${PGURL:-postgres:///postgres}" -qc "drop database $DB" >/dev/null' EXIT
URL="${PGURL:-postgres:///postgres}"; URL="${URL%/*}/$DB"
psql "$URL" -q -v ON_ERROR_STOP=1 -f supabase/tests/supabase_stub.sql
for f in supabase/migrations/*.sql; do psql "$URL" -q -v ON_ERROR_STOP=1 -f "$f"; done
psql "$URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_testleri.sql

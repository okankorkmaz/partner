#!/usr/bin/env bash
# Yerel PostgreSQL üzerinde şemayı kurar ve testleri çalıştırır.
# Her test dosyası kendi boş veritabanında çalışır.
# Kullanım: PGURL=postgres://... supabase/tests/calistir.sh [test dosyası ...]
set -euo pipefail
cd "$(dirname "$0")/../.."
KOK="${PGURL:-postgres:///postgres}"
TESTLER=("$@")
[ ${#TESTLER[@]} -eq 0 ] && TESTLER=(supabase/tests/*_testleri.sql)
for test in "${TESTLER[@]}"; do
  DB=crm_test_$$
  psql "$KOK" -qc "create database $DB" >/dev/null
  trap 'psql "$KOK" -qc "drop database if exists $DB" >/dev/null' EXIT
  URL="${KOK%/*}/$DB"
  psql "$URL" -q -v ON_ERROR_STOP=1 -f supabase/tests/supabase_stub.sql
  for f in supabase/migrations/*.sql; do PGOPTIONS="-c client_min_messages=warning" psql "$URL" -q -v ON_ERROR_STOP=1 -f "$f"; done
  echo "== $test"
  psql "$URL" -q -v ON_ERROR_STOP=1 -f "$test"
  psql "$KOK" -qc "drop database $DB" >/dev/null
done

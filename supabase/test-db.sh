#!/usr/bin/env bash
# يشغّل PostgreSQL مؤقتًا، يطبّق الترحيلات مرتين (اختبار إعادة التنفيذ)، ثم يشغّل اختبارات الصلاحيات.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
PGBIN=/usr/lib/postgresql/16/bin
DIR="${PGTEST_DIR:-$(mktemp -d -p /var/tmp almoalem-pg.XXXXXX)}"
PORT=54329
chmod 755 "$DIR"; chown postgres "$DIR" 2>/dev/null || true
run() { su postgres -c "$*"; }
run "$PGBIN/initdb -D $DIR/data -A trust -E UTF8 --locale=C.UTF-8 >/dev/null"
run "$PGBIN/pg_ctl -D $DIR/data -o '-p $PORT -k $DIR' -l $DIR/log -w start >/dev/null"
trap 'run "$PGBIN/pg_ctl -D $DIR/data -m immediate stop >/dev/null" || true' EXIT
PSQL="psql -h $DIR -p $PORT -U postgres -v ON_ERROR_STOP=1 -q"
$PSQL -d postgres -c "create database almoalem" >/dev/null
export PGOPTIONS='--client-min-messages=warning'
$PSQL -d almoalem -f "$HERE/test-stub.sql"
for pass in 1 2; do
  for f in "$HERE"/migrations/*.sql; do $PSQL -d almoalem -f "$f" >/dev/null; done
  echo "تطبيق الترحيلات (المرة $pass): OK"
done
$PSQL -d almoalem -f "$HERE/seed.sql" >/dev/null; echo "seed: OK"
unset PGOPTIONS
PGOPTIONS='--client-min-messages=notice' psql -h $DIR -p $PORT -U postgres -d almoalem -v ON_ERROR_STOP=1 -q -f "$HERE/tests.sql" 2>&1 | grep -E "PASS|FAIL|النتيجة|ERROR" || true

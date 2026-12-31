#!/usr/bin/env bash
# BO8 : essai de base.sql sur un PostgreSQL local jetable (initdb dans un dossier temporaire, socket Unix seule, aucun accès réseau, rien d'installé).
# Usage : bash scripts/bo8/essai_sql.sh
set -u
cd "$(dirname "$0")/../.." || exit 2
PGBIN=$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)
D=$(mktemp -d /var/tmp/e1c-tmp/bo8_pg.XXXXXX)
trap '"$PGBIN"/pg_ctl -D "$D/data" -m immediate stop >/dev/null 2>&1; rm -rf "$D"' EXIT
nice -n 10 "$PGBIN"/initdb -D "$D/data" -A trust -U essai >/dev/null || exit 2
"$PGBIN"/pg_ctl -D "$D/data" -o "-c listen_addresses='' -c unix_socket_directories=$D -c fsync=off" -l "$D/log" -w start >/dev/null || { cat "$D/log"; exit 2; }
"$PGBIN"/createdb -h "$D" -U essai bo8
"$PGBIN"/psql -h "$D" -U essai -d bo8 -v ON_ERROR_STOP=1 -q -f scripts/bo8/essai_sql.sql

#!/usr/bin/env bash
# A safety copy of the Supabase database, and the way back. How and when to use it: docs/backup.md.
#
#   BAZA=postgresql://...  LOZINKA=...  scripts/kopija.sh spremi <file>   makes an encrypted copy
#   BAZA=postgresql://...  LOZINKA=...  scripts/kopija.sh vrati <file>    puts it into an EMPTY Supabase project
#   PROBA=postgresql://... LOZINKA=...  scripts/kopija.sh proba <file>    tries the way back on a plain, empty Postgres
#
# The copy holds the accounts, everyone's backup and the leagues. Left out on purpose: the schema podsjetnici (phone
# addresses and the password for reminders), so that a restored project can't send anything to real phones. The app
# gives its address again the next time it is opened.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${LOZINKA:?The password the copy is locked with is missing}"
STO="${1:-}" DATOTEKA="${2:-}"
[ -n "$DATOTEKA" ] || { echo "Usage: scripts/kopija.sh spremi|vrati|proba <file>"; exit 2; }
# The tools have to be as new as the server; PG_ALAT can run them from a container.
pg() { ${PG_ALAT:-} "$@"; }
TABLICE=(-t auth.users -t auth.identities -t 'public.*' -t 'liga.*')
RADNI="$(mktemp -d)"; trap 'rm -rf "$RADNI"' EXIT; chmod 700 "$RADNI"

otkljucaj() { gpg --batch --quiet --yes --pinentry-mode loopback --passphrase-fd 3 -d "$DATOTEKA" 3<<<"$LOZINKA" > "$RADNI/kopija"; }
# "schema.table rows" for every table in the copy.
u_kopiji() { pg pg_restore --data-only -f - < "$RADNI/kopija" | awk '/^COPY .* FROM stdin;$/ { t = $2; n = 0; u = 1; next } u && /^\\\.$/ { print t, n; u = 0; next } u { n++ }' | sort; }
u_bazi() { while read -r t _; do echo "$t $(pg psql "$1" -qAtc "select count(*) from $t" < /dev/null)"; done; }

spremi() {
  : "${BAZA:?The address of the database is missing}"
  pg pg_dump "$BAZA" -Fc --no-owner --no-privileges "${TABLICE[@]}" > "$RADNI/kopija"
  u_kopiji > "$RADNI/redovi"
  # A copy without accounts or backups is no copy: better a red run than a file that looks fine.
  for t in auth.users auth.identities public.kopije liga.igraci; do
    awk -v t="$t" '$1 == t && $2 > 0 { ima = 1 } END { exit !ima }' "$RADNI/redovi" || { echo "Nothing in $t, so this is not a copy of the live database."; exit 1; }
  done
  gpg --batch --quiet --yes --pinentry-mode loopback --passphrase-fd 3 --symmetric --cipher-algo AES256 --s2k-count 65011712 -o "$DATOTEKA" 3<<<"$LOZINKA" < "$RADNI/kopija"
  echo "Copied: $(awk '{ t++; r += $2 } END { print r " rows from " t " tables" }' "$RADNI/redovi"), $(du -h "$DATOTEKA" | cut -f1)"
}

vrati() {
  : "${BAZA:?The address of the new, empty project is missing}"
  otkljucaj
  # Only ever into an empty project, never over people's data.
  local ljudi; ljudi="$(pg psql "$BAZA" -qAtc 'select count(*) from auth.users' < /dev/null)"
  [ "$ljudi" = 0 ] || { echo "This project already has $ljudi accounts. A copy goes only into an empty one."; exit 1; }
  if [ "$(pg psql "$BAZA" -qAtc "select to_regclass('public.kopije') is null" < /dev/null)" = t ]; then
    for m in supabase/migrations/*.sql; do
      # On the plain Postgres of a trial there is no clock and no web call; the trial stands in for them.
      { echo 'set client_min_messages = warning;'; if [ -n "${BEZ_DODATAKA:-}" ]; then sed -E 's/^create extension if not exists \w+;//' "$m"; else cat "$m"; fi; } | pg psql "$BAZA" -qX -v ON_ERROR_STOP=1 --single-transaction > /dev/null
    done
  fi
  # Triggers and the order of tables don't matter while this runs; it all goes in, or none of it does.
  { echo 'set session_replication_role = replica;'; pg pg_restore --data-only -f - < "$RADNI/kopija"; } | pg psql "$BAZA" -qX -v ON_ERROR_STOP=1 --single-transaction > /dev/null
  u_kopiji > "$RADNI/redovi"
  u_bazi "$BAZA" < "$RADNI/redovi" > "$RADNI/vraceno"
  diff "$RADNI/redovi" "$RADNI/vraceno" || { echo "The rows don't match: copy on the left, database on the right."; exit 1; }
  echo "Restored: $(awk '{ t++; r += $2 } END { print r " rows in " t " tables" }' "$RADNI/vraceno"), every table as in the copy"
}

proba() {
  : "${PROBA:?The address of the empty Postgres is missing}"
  otkljucaj
  pg psql "$PROBA" -qX -v ON_ERROR_STOP=1 < scripts/kopija-supabase.sql > /dev/null
  # What Supabase itself would have: its two account tables, built the way they were when the copy was made.
  pg pg_restore --section=pre-data -n auth --no-owner --no-privileges -f - < "$RADNI/kopija" | pg psql "$PROBA" -qX -v ON_ERROR_STOP=1 > /dev/null
  pg psql "$PROBA" -qX -v ON_ERROR_STOP=1 -c 'alter table auth.users add primary key (id)' < /dev/null
  BAZA="$PROBA" BEZ_DODATAKA=1 vrati
  pg psql "$PROBA" -qX -v ON_ERROR_STOP=1 < scripts/kopija-provjera.sql
}

case "$STO" in spremi | vrati | proba) "$STO" ;; *) echo "Unknown: $STO"; exit 2 ;; esac

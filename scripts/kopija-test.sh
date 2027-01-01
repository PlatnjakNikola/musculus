#!/usr/bin/env bash
# The whole way there and back with made-up people: a small Supabase, a copy of it, and the copy in another database.
# Runs on GitHub with every pull request, so a migration can't quietly break the way back.
#   SERVER=postgresql://postgres@localhost:5432 scripts/kopija-test.sh
set -euo pipefail
cd "$(dirname "$0")/.."
: "${SERVER:?The address of a Postgres for the test is missing}"
RADNI="$(mktemp -d)"; trap 'rm -rf "$RADNI"' EXIT
pg() { ${PG_ALAT:-} "$@"; }
sql() { { echo 'set client_min_messages = warning;'; cat; } | pg psql "$SERVER/$1" -qX -v ON_ERROR_STOP=1; }
export LOZINKA="Čvor i 2 razmaka'\""
for b in izvor cilj prazna; do echo "drop database if exists $b;" | sql postgres; echo "create database $b;" | sql postgres; done

ljudi() { sql "$1" < scripts/kopija-supabase.sql; sql "$1" < scripts/kopija-ljudi.sql; for m in supabase/migrations/*.sql; do sed -E 's/^create extension if not exists \w+;//' "$m" | sql "$1" > /dev/null; done; }
ljudi izvor; ljudi prazna
sql izvor > /dev/null <<'SQL'
insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at)
  select format('00000000-0000-4000-8000-%s', lpad(n::text, 12, '0'))::uuid, format('covjek%s@example.com', n), jsonb_build_object('full_name', format('Čovjek Šesti %s', n)), now() from generate_series(1, 25) n;
insert into auth.identities (provider_id, user_id, identity_data, provider) select 'g-' || email, id, jsonb_build_object('email', upper(email)), 'google' from auth.users;
do $$
declare u uuid; kod text; ja jsonb;
begin
  for u in select id from auth.users order by id loop
    perform set_config('request.jwt.claim.sub', u::text, true);
    -- Text that trips up careless copying: quotes, a tab, a new line, a backslash, an emoji.
    ja := jsonb_build_object('podaci', jsonb_build_object('treninzi', '[]'::jsonb, 'biljeska', E'Klupa "jaka"\tod 100\nkg \\. 💪 ' || u));
    perform public.spremi_kopiju(ja, '{}', 0, 'test');
    perform public.azuriraj_ligu(null);
    if u::text like '%001' then perform public.stvori_malu_ligu('Ekipa'); select m.kod into kod from liga.male_lige m; else perform public.pridruzi_se(kod); end if;
  end loop;
end $$;
-- Supabase keeps the address of a phone too; a copy must not.
insert into podsjetnici.postavke (adresa, lozinka) values ('https://example.com', 'TAJNA-LOZINKA') on conflict (jedini) do update set lozinka = excluded.lozinka;
SQL

pao() { echo "FAILED: $1"; exit 1; }
odbija() { local sto="$1"; shift; if "$@" > "$RADNI/van" 2>&1; then cat "$RADNI/van"; pao "$sto"; fi; echo "ok  $sto"; }

BAZA="$SERVER/izvor" scripts/kopija.sh spremi "$RADNI/kopija.gpg"
PROBA="$SERVER/cilj" scripts/kopija.sh proba "$RADNI/kopija.gpg"
# Not only as many rows: the same rows.
for t in auth.users auth.identities public.kopije liga.igraci liga.male_lige liga.clanovi_male; do
  a="$(echo "select md5(string_agg(to_jsonb(x)::text, '|' order by to_jsonb(x)::text)) from $t x" | pg psql "$SERVER/izvor" -qAt)"
  b="$(echo "select md5(string_agg(to_jsonb(x)::text, '|' order by to_jsonb(x)::text)) from $t x" | pg psql "$SERVER/cilj" -qAt)"
  [ -n "$a" ] && [ "$a" = "$b" ] || pao "$t is not the same"
done
echo 'ok  every row is the same'
[ "$(echo "select count(*) from podsjetnici.postavke where lozinka = 'TAJNA-LOZINKA'" | pg psql "$SERVER/cilj" -qAt)" = 0 ] || pao 'the password for reminders came along'
LC_ALL=C grep -qa 'covjek1@example.com\|PGDMP' "$RADNI/kopija.gpg" && pao 'the file can be read without the password'
echo 'ok  the file is locked, and has no password for reminders in it'

odbija 'a project that has people in it is left alone' env BAZA="$SERVER/izvor" scripts/kopija.sh vrati "$RADNI/kopija.gpg"
odbija 'a wrong password' env LOZINKA=kriva BAZA="$SERVER/prazna" scripts/kopija.sh vrati "$RADNI/kopija.gpg"
odbija 'an empty database is not copied as if it were the live one' env BAZA="$SERVER/prazna" scripts/kopija.sh spremi "$RADNI/prazna.gpg"
[ ! -e "$RADNI/prazna.gpg" ] || pao 'an empty copy was left behind'
head -c "$(($(stat -c %s "$RADNI/kopija.gpg") / 2))" "$RADNI/kopija.gpg" > "$RADNI/pola.gpg"
odbija 'half a file' env BAZA="$SERVER/prazna" scripts/kopija.sh vrati "$RADNI/pola.gpg"
[ "$(echo 'select count(*) from auth.users' | pg psql "$SERVER/prazna" -qAt)" = 0 ] || pao 'half a copy got in'
echo 'All good: there and back.'

-- Workout reminders on the phone. The app works out the next two weeks of them itself (src/lib/podsjetnici.ts) and
-- leaves them here with the address of the phone; every five minutes the database hands over the ones that are due to
-- the app's server (api/podsjetnici.ts), which sends them. Run once in the Supabase SQL Editor. Safe to run again.
-- Before running it, put the password in place of STAVI_LOZINKU at the bottom (it is made from the push key and is
-- never kept in this public repo).

create schema if not exists podsjetnici;
revoke all on schema podsjetnici from public, anon, authenticated;

-- One row per phone. `red` is the list of reminders still to come: [{"k": time, "n": title, "t": text}].
create table if not exists podsjetnici.telefoni (
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null check (char_length(endpoint) <= 1000),
  pretplata jsonb not null check (octet_length(pretplata::text) <= 1500),
  red jsonb not null check (jsonb_typeof(red) = 'array'),
  azurirano timestamptz not null default now(),
  primary key (user_id, endpoint)
);
alter table podsjetnici.telefoni enable row level security;
revoke all on podsjetnici.telefoni from public, anon, authenticated;

-- Where reminders are sent, and the password for it. No role the app uses can read it.
create table if not exists podsjetnici.postavke (
  jedini boolean primary key default true check (jedini),
  adresa text not null,
  lozinka text not null
);
alter table podsjetnici.postavke enable row level security;
revoke all on podsjetnici.postavke from public, anon, authenticated;

-- The app's reminders for this phone, in place of the ones before; an empty list turns them off here.
create or replace function public.postavi_podsjetnike(p_pretplata jsonb, p_red jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  adresa text := p_pretplata ->> 'endpoint';
  cisto jsonb;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if adresa is null or adresa !~ '^https://(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)/'
    or char_length(adresa) > 1000 or jsonb_typeof(p_pretplata -> 'keys') is distinct from 'object' then
    raise exception 'not a push address' using errcode = '22023';
  end if;
  -- A phone belongs to whoever is signed in on it now.
  delete from podsjetnici.telefoni where endpoint = adresa and user_id <> uid;
  if p_red is null or jsonb_typeof(p_red) <> 'array' or jsonb_array_length(p_red) = 0 then
    delete from podsjetnici.telefoni where user_id = uid and endpoint = adresa;
    return 0;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('k', to_char(k at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'n', left(n, 80), 't', left(t, 200)) order by k), '[]'::jsonb)
    into cisto
    from (
      select (e ->> 'k')::timestamptz as k, coalesce(e ->> 'n', '') as n, coalesce(e ->> 't', '') as t
      from jsonb_array_elements(p_red) with ordinality as x(e, i) where i <= 14
    ) s where k > now() and k < now() + interval '30 days' and n <> '';
  insert into podsjetnici.telefoni as f (user_id, endpoint, pretplata, red)
    values (uid, adresa, jsonb_build_object('endpoint', adresa, 'keys', p_pretplata -> 'keys'), cisto)
    on conflict (user_id, endpoint) do update set pretplata = excluded.pretplata, red = excluded.red, azurirano = now();
  -- Five phones a person; the ones not opened the longest go first.
  delete from podsjetnici.telefoni f where f.user_id = uid and f.endpoint in (
    select o.endpoint from podsjetnici.telefoni o where o.user_id = uid order by o.azurirano desc offset 5);
  return jsonb_array_length(cisto);
end $$;
revoke all on function public.postavi_podsjetnike(jsonb, jsonb) from public, anon;
grant execute on function public.postavi_podsjetnike(jsonb, jsonb) to authenticated;

-- Takes the reminders that are due out of the lists and returns them. Ones more than two hours late are dropped.
create or replace function podsjetnici.uzmi_dospjele(sada timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  dospjeli jsonb;
begin
  with redak as (
    select f.user_id, f.endpoint, f.pretplata, e, (e ->> 'k')::timestamptz as k
    from podsjetnici.telefoni f, jsonb_array_elements(f.red) e
    where (e ->> 'k')::timestamptz <= sada
  ), zadnji as (
    -- One a phone: the newest, if several came due while the server was away.
    select distinct on (user_id, endpoint) * from redak where k > sada - interval '2 hours' order by user_id, endpoint, k desc
  ), ociscen as (
    update podsjetnici.telefoni f
      set red = coalesce((select jsonb_agg(e order by e ->> 'k') from jsonb_array_elements(f.red) e where (e ->> 'k')::timestamptz > sada), '[]'::jsonb)
      where (f.user_id, f.endpoint) in (select user_id, endpoint from redak)
  )
  select jsonb_agg(jsonb_build_object('pretplata', pretplata, 'naslov', e ->> 'n', 'tekst', e ->> 't')) into dospjeli from zadnji;
  -- A phone not opened for a month and a half with nothing left to send is forgotten.
  delete from podsjetnici.telefoni where red = '[]'::jsonb and azurirano < sada - interval '45 days';
  return dospjeli;
end $$;
revoke all on function podsjetnici.uzmi_dospjele(timestamptz) from public, anon, authenticated;

-- What runs every five minutes: hands the due ones to the app's server.
create or replace function podsjetnici.posalji() returns void
language plpgsql security definer set search_path = '' as $$
declare
  p podsjetnici.postavke;
  dospjeli jsonb;
begin
  select * into p from podsjetnici.postavke;
  if not found then return; end if;
  dospjeli := podsjetnici.uzmi_dospjele();
  if dospjeli is null then return; end if;
  perform net.http_post(url := p.adresa, body := jsonb_build_object('red', dospjeli),
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || p.lozinka), timeout_milliseconds := 30000);
end $$;
revoke all on function podsjetnici.posalji() from public, anon, authenticated;

-- From here on: the parts only a real Supabase has (the clock and calling a web address).
create extension if not exists pg_cron;
create extension if not exists pg_net;

insert into podsjetnici.postavke (adresa, lozinka) values ('https://musculus-psi.vercel.app/api/podsjetnici', 'STAVI_LOZINKU')
  on conflict (jedini) do update set adresa = excluded.adresa, lozinka = excluded.lozinka;

select cron.schedule('musculus-podsjetnici', '*/5 * * * *', 'select podsjetnici.posalji()');

select 'Reminders are ready' as rezultat;

-- The end of a rest waits here, not in a running server. The app's server (api/odmor.ts) only leaves it here; every ten
-- seconds the database hands over the ones that are about to end, with the password it already has for reminders
-- (0006_podsjetnici.sql). The same place counts the requests, so the limits hold however many copies of the server run.
-- Run once in the Supabase SQL Editor, after 0006. Nothing to fill in. Safe to run again.

-- One rest per phone: a newer one takes the place of the older, and the same one asked for twice is still one message.
-- A row is gone as soon as it is handed over. No account: a rest also ends for people who never signed in.
create table if not exists podsjetnici.odmori (
  telefon text primary key,
  pretplata jsonb not null check (octet_length(pretplata::text) <= 1500),
  kraj bigint not null,
  kada timestamptz not null
);
alter table podsjetnici.odmori enable row level security;
revoke all on podsjetnici.odmori from public, anon, authenticated;

-- Requests in the last ten minutes, by phone and by network. Both are codes that can't be turned back into an address.
create table if not exists podsjetnici.zahtjevi (
  tko text primary key,
  od timestamptz not null,
  broj integer not null
);
alter table podsjetnici.zahtjevi enable row level security;
revoke all on podsjetnici.zahtjevi from public, anon, authenticated;

-- One more request from this phone or network; how many that makes in the running ten minutes. One statement, so requests
-- that come at the same moment are all counted.
create or replace function podsjetnici.broji(p_tko text) returns integer
language sql security definer set search_path = '' as $$
  insert into podsjetnici.zahtjevi as z (tko, od, broj) values (p_tko, now(), 1)
    on conflict (tko) do update set
      od = case when z.od < now() - interval '10 minutes' then now() else z.od end,
      broj = case when z.od < now() - interval '10 minutes' then 1 else z.broj + 1 end
    returning broj;
$$;
revoke all on function podsjetnici.broji(text) from public, anon, authenticated;

-- The app's server leaves a rest here. Answers 'ceka' (the database will hand it over), 'sam' (so short that the server
-- waits it out itself), or why not: 'telefon', 'mreza' or 'puno'. Only with the password: a visitor can call it, but
-- learns and changes nothing.
create or replace function public.cekaj_odmor(p_lozinka text, p_pretplata jsonb, p_kraj bigint, p_za integer, p_mreza text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  adresa text := p_pretplata ->> 'endpoint';
  kod text;
begin
  if p_lozinka is null or not exists (select 1 from podsjetnici.postavke where sha256(convert_to(lozinka, 'UTF8')) = sha256(convert_to(p_lozinka, 'UTF8'))) then
    raise exception 'wrong password' using errcode = '42501';
  end if;
  if adresa is null or adresa !~ '^https://(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)/'
    or char_length(adresa) > 1000 or jsonb_typeof(p_pretplata -> 'keys') is distinct from 'object' or p_kraj is null or p_mreza is null
    or p_za is null or p_za not between 1 and 1800 then
    raise exception 'not a rest' using errcode = '22023';
  end if;
  kod := encode(sha256(convert_to(adresa, 'UTF8')), 'hex');
  -- A full gym on one Wi-Fi stays far below 600 in ten minutes, and nobody rests thirty times in them.
  if podsjetnici.broji('m ' || p_mreza) > 600 then return 'mreza'; end if;
  if podsjetnici.broji('t ' || kod) > 30 then return 'telefon'; end if;
  if p_za <= 15 then return 'sam'; end if;
  if (select count(*) from podsjetnici.odmori) >= 2000 then return 'puno'; end if;
  insert into podsjetnici.odmori as o (telefon, pretplata, kraj, kada)
    values (kod, jsonb_build_object('endpoint', adresa, 'keys', p_pretplata -> 'keys'), p_kraj, now() + make_interval(secs => p_za))
    on conflict (telefon) do update set pretplata = excluded.pretplata, kraj = excluded.kraj, kada = excluded.kada;
  return 'ceka';
end $$;
revoke all on function public.cekaj_odmor(text, jsonb, bigint, integer, text) from public, authenticated;
grant execute on function public.cekaj_odmor(text, jsonb, bigint, integer, text) to anon;

-- Takes out the rests that end before the next look, with the moment each one ends. Ones more than a minute late are
-- dropped: by then the next set is done. Old counts go too.
create or replace function podsjetnici.uzmi_odmore(sada timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  gotovi jsonb;
begin
  with uzeti as (
    delete from podsjetnici.odmori where kada <= sada + interval '13 seconds' returning pretplata, kraj, kada
  )
  select jsonb_agg(jsonb_build_object('pretplata', pretplata, 'kraj', kraj, 'kada', floor(extract(epoch from kada) * 1000)) order by kada)
    into gotovi from uzeti where kada > sada - interval '1 minute';
  delete from podsjetnici.zahtjevi where tko in (select tko from podsjetnici.zahtjevi where od < sada - interval '10 minutes' for update skip locked);
  return gotovi;
end $$;
revoke all on function podsjetnici.uzmi_odmore(timestamptz) from public, anon, authenticated;

-- What runs every ten seconds: hands them to the app's server, which waits the last few seconds and sends them.
create or replace function podsjetnici.posalji_odmore() returns void
language plpgsql security definer set search_path = '' as $$
declare
  p podsjetnici.postavke;
  gotovi jsonb;
begin
  select * into p from podsjetnici.postavke;
  if not found then return; end if;
  gotovi := podsjetnici.uzmi_odmore();
  if gotovi is null then return; end if;
  perform net.http_post(url := p.adresa, body := jsonb_build_object('odmori', gotovi),
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || p.lozinka), timeout_milliseconds := 30000);
end $$;
revoke all on function podsjetnici.posalji_odmore() from public, anon, authenticated;

-- From here on: the parts only a real Supabase has.
select cron.schedule('musculus-odmori', '10 seconds', 'select podsjetnici.posalji_odmore()');
-- The clock writes down every look it takes; a day of that is plenty.
select cron.schedule('musculus-zapisnik', '23 3 * * *', $$delete from cron.job_run_details where end_time < now() - interval '1 day'$$);

select case when exists (select 1 from podsjetnici.postavke where lozinka <> 'STAVI_LOZINKU')
  then 'Rests are ready' else 'Run 0006_podsjetnici.sql with the password first' end as rezultat;
